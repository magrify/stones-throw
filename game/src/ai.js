// Stone's Throw — the Rink AI's shot calling.
//
// The AI reads the house the way a skip does: if the other team holds the
// shot stone it tries to take it out, if it holds the shot itself it guards
// or draws another in, and otherwise it draws at the button. Every plan is
// test-thrown on a copy of the ice with the game's own physics and corrected
// once before it is played, then given a human amount of error.

import { PHYSICS, SHEET } from './config.js';
import {
  distanceToTee, inHouse, makeStone, projectedRest, speedOf, throwStone,
} from './physics.js';

function bestDistance(stones, team) {
  const mine = stones.filter((s) => s.team === team && inHouse(s)).map(distanceToTee);
  return mine.length ? Math.min(...mine) : Infinity;
}

function trial(match, angle, speed, curl) {
  const stone = makeStone(match.currentTeam(), 0, SHEET.releaseY);
  throwStone(stone, angle, speed, curl);
  const rest = projectedRest(stone, [...match.stones, stone], false);
  return rest;
}

/** Speed that brings a copy of the shot to rest nearest the target point. */
function planDraw(match, tx, ty, curl) {
  let angle = Math.atan2(tx, SHEET.releaseY - ty);
  let speed = 12.3;
  for (let pass = 0; pass < 2; pass++) {
    const rest = trial(match, angle, speed, curl);
    angle -= Math.atan2(rest.x - tx, SHEET.releaseY - rest.y) * 0.85;
    speed += (Math.hypot(tx, ty - SHEET.releaseY) - Math.hypot(rest.x, rest.y - SHEET.releaseY)) * 0.16;
    speed = Math.min(PHYSICS.maxThrowSpeed, Math.max(PHYSICS.minThrowSpeed, speed));
  }
  return { angle, speed, curl };
}

export function chooseShot(match) {
  const rng = match.rng;
  const team = match.currentTeam();
  const opp = 1 - team;
  const mine = bestDistance(match.stones, team);
  const theirs = bestDistance(match.stones, opp);
  const lastStone = match.stonesLeft(team) === 1;

  let plan;
  if (theirs < mine && theirs < 4.6) {
    // Their stone is the shot: take it out with heavy weight, no handle.
    const target = match.stones
      .filter((s) => s.team === opp && inHouse(s))
      .sort((a, b) => distanceToTee(a) - distanceToTee(b))[0];
    plan = {
      angle: Math.atan2(target.x, SHEET.releaseY - target.y),
      speed: 16.2 + rng.range(0, 0.5),
      curl: 0,
      mode: 'takeout',
    };
  } else if (mine <= theirs && match.stones.some((s) => s.team === team && inHouse(s))) {
    // We hold the shot: guard it, or draw a second stone in behind cover.
    if (rng.next() < 0.5) {
      const guard = { x: clampX(rng.range(-1.6, 1.6)), y: SHEET.hogFarY - rng.range(2.2, 3.6) };
      plan = { ...planDraw(match, guard.x, guard.y, guard.x > 0 ? -1 : 1), mode: 'guard' };
    } else {
      const tx = clampX(rng.range(-1.8, 1.8));
      plan = { ...planDraw(match, tx, SHEET.teeY + rng.range(0.2, 1.4), tx > 0 ? -1 : 1), mode: 'draw' };
    }
  } else {
    // Open house or their stone is buried: draw at the button.
    const tx = clampX(rng.range(-0.9, 0.9));
    plan = { ...planDraw(match, tx, SHEET.teeY + rng.range(-0.3, 0.7), tx > 0 ? -1 : 1), mode: 'draw' };
  }

  // A human amount of error, less of it with the last stone of the end.
  const err = lastStone ? 0.55 : 1;
  plan.angle += rng.gaussian() * 0.0055 * err;
  plan.speed += rng.gaussian() * 0.22 * err;
  plan.speed = Math.min(PHYSICS.maxThrowSpeed, Math.max(PHYSICS.minThrowSpeed, plan.speed));
  return plan;
}

function clampX(x) {
  return Math.min(SHEET.halfWidth - 1, Math.max(-SHEET.halfWidth + 1, x));
}

/**
 * Whether the AI sends the sweepers for this stone: its unswept projection
 * comes up well short of the house, so the brooms buy it the last yards.
 */
export function aiShouldSweep(match, stone) {
  if (speedOf(stone) < 3.2) return false;
  const rest = projectedRest(stone, match.stones, false);
  return rest.y > SHEET.teeY + 6.2 && rest.y < SHEET.hogFarY + 6;
}
