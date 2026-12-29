// Stone's Throw — the browser shell: the frame loop that ties the match,
// the input, the AI, the sound and the drawing together.
//
// Physics runs in fixed 1/240 steps, multiplied by the speed setting.
// With ?shot=<name> in the address the shell sets up a screenshot scene
// instead of a live match and leaves the input alone.

import { Match } from './game.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { draw } from './render.js';
import { aiShouldSweep, chooseShot } from './ai.js';
import { buildScene } from './shots.js';
import { makeRng } from './random.js';
import { speedOf } from './physics.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const sound = new Sound();
const view = {
  match: null,
  time: 0,
  aimAngle: 0,
  chargePower: null,
  playerCurl: 1,
  speedMul: 1,
  muted: false,
  hitBoxes: {},
  sweepHeld: false,
};

function startMatch(match) {
  match.phase = match.firstTeam() === 1 ? 'aiWait' : 'aim';
  match.timer = 0.9;
}

function freshMatch() {
  const match = new Match(makeRng((Math.random() * 1e9) | 0));
  startMatch(match);
  match.phase = 'title';
  return match;
}

view.match = freshMatch();
if (shot) buildScene(shot, view.match, view);

const hooks = {
  ensureAudio: () => sound.ensure(),
  startGame: () => startMatch(view.match),
  throw: (angle, speed, curl) => view.match.startThrow(angle, speed, curl),
  toggleMute: () => {
    view.muted = !view.muted;
    sound.ensure();
    sound.setMuted(view.muted);
  },
  restart: () => {
    view.match = freshMatch();
    startMatch(view.match);
  },
};
const input = new Input(canvas, view, hooks);
if (shot) {
  // Screenshot scenes are posed, not played.
  canvas.style.pointerEvents = 'none';
}

// A handle for the maker's play-test script; harmless in normal play.
window.__game = { view, hooks };

let aiSweep = false;
let aiSweepTimer = 0;
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  view.time += dt;
  input.update(dt);
  const match = view.match;

  if (match.phase === 'slide' && match.live) {
    if (match.live.team === 0) {
      match.sweeping = view.sweepHeld;
    } else {
      aiSweepTimer -= dt;
      if (aiSweepTimer <= 0) {
        aiSweepTimer = 0.15;
        aiSweep = aiShouldSweep(match, match.live);
      }
      match.sweeping = aiSweep;
    }
  }

  const steps = Math.max(1, Math.round(dt * view.speedMul * 240));
  for (let i = 0; i < steps; i++) {
    match.update(1 / 240);
    if (shot === 'play' && match.phase !== 'slide') buildScene('play', match, view);
  }
  for (const stone of match.stones) {
    if (stone.moving) stone.rot = (stone.rot ?? 0) + stone.curl * speedOf(stone) * dt * 0.35;
  }
  for (const event of match.events.splice(0)) {
    if (event.type === 'hit') sound.clack(event.force);
    else if (event.type === 'endScored') sound.chime();
    else if (event.type === 'aiThrow') {
      const plan = chooseShot(match);
      match.startThrow(plan.angle, plan.speed, plan.curl);
    }
  }
  const liveSpeed = match.live && match.stones.includes(match.live) ? speedOf(match.live) : 0;
  sound.setSlide(match.phase === 'slide' ? liveSpeed : 0, match.sweeping);
  draw(ctx, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
