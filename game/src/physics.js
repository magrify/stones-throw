// Stone's Throw — stone physics: sliding, curl, sweeping and collisions.
//
// Pure functions over plain stone objects, with no browser calls, so the AI
// can run the same step forward on copies to judge where a shot comes to
// rest. A stone is { team, x, y, vx, vy, curl, moving, crossedHog,
// touchedPlay } in sheet units; curl is -1, 0 or 1, the handle the thrower
// put on it.

import { PHYSICS, SHEET } from './config.js';

export function makeStone(team, x, y) {
  return {
    team, x, y,
    vx: 0, vy: 0, curl: 0,
    moving: false, crossedHog: false, touchedPlay: false,
  };
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

/** Send a stone off: angle in radians from straight up the sheet. */
export function throwStone(stone, angle, speed, curl) {
  stone.vx = Math.sin(angle) * speed;
  stone.vy = -Math.cos(angle) * speed;
  stone.curl = curl;
  stone.moving = true;
}

/** Lateral acceleration from the handle: grows as the stone slows down. */
export function curlAccel(speed) {
  const late = Math.min(1, Math.max(0.15, 1.18 - speed / 13));
  return PHYSICS.curlStrength * late;
}

function integrate(stone, dt, frictionScale, curlScale) {
  const speed = speedOf(stone);
  if (speed === 0) return;
  const decel = PHYSICS.friction * frictionScale;
  const after = Math.max(0, speed - decel * dt);
  if (after <= PHYSICS.stopSpeed) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return;
  }
  const keep = after / speed;
  stone.vx *= keep;
  stone.vy *= keep;
  if (stone.curl !== 0) {
    stone.vx += stone.curl * curlAccel(after) * curlScale * dt;
  }
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  if (stone.y + SHEET.stoneRadius < SHEET.hogFarY) stone.crossedHog = true;
}

function collide(a, b, events) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = SHEET.stoneRadius * 2;
  if (dist === 0 || dist >= min) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel >= 0) return;
  const impulse = (-(1 + PHYSICS.restitution) * rel) / 2;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  for (const s of [a, b]) {
    if (speedOf(s) > PHYSICS.stopSpeed) s.moving = true;
    else { s.vx = 0; s.vy = 0; s.moving = false; }
  }
  if (a.crossedHog || b.crossedHog) {
    a.touchedPlay = true;
    b.touchedPlay = true;
  }
  events.push({ type: 'hit', force: Math.min(1, Math.abs(rel) / 9) });
}

/**
 * Advance every stone by dt seconds. `live` is the stone just thrown and
 * `sweeping` says its team is on the brooms: less friction, straighter line.
 * Returns the collision events of this step, for sound.
 */
export function stepStones(stones, dt, live, sweeping) {
  const events = [];
  for (const stone of stones) {
    if (!stone.moving) continue;
    const isLive = stone === live;
    integrate(
      stone, dt,
      isLive && sweeping ? PHYSICS.sweepFriction : 1,
      isLive && sweeping ? PHYSICS.sweepCurl : 1,
    );
  }
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      collide(stones[i], stones[j], events);
    }
  }
  return events;
}

export function allStopped(stones) {
  return stones.every((s) => !s.moving);
}

export function distanceToTee(stone) {
  return Math.hypot(stone.x, stone.y - SHEET.teeY);
}

/** A stone counts in the house when any part of it touches the 12-foot ring. */
export function inHouse(stone) {
  return distanceToTee(stone) <= SHEET.houseRadii[0] + SHEET.stoneRadius;
}

/**
 * Where a copy of this stone comes to rest among copies of the others, with
 * the same step the game uses. The AI plans with it; nothing here mutates
 * the real stones.
 */
export function projectedRest(stone, stones, sweeping) {
  const copies = stones.map((s) => ({ ...s }));
  const mine = copies[stones.indexOf(stone)];
  const dt = 1 / 30;
  for (let t = 0; t < 14 * 30; t++) {
    stepStones(copies, dt, mine, sweeping);
    if (allStopped(copies)) break;
  }
  return mine;
}
