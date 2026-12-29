// Stone's Throw — the screenshot scenes.
//
// Opening the game with ?shot=play, ?shot=house or ?shot=score sets up a
// fixed, real position of a match in progress, so the maker's screenshots
// are honest renders of the game's own state: the same stones, scoreboard
// and overlays a player sees. The play scene keeps a stone sliding under
// the brooms; when it comes to rest the scene is set up again.

import { SHEET } from './config.js';
import { makeStone, throwStone } from './physics.js';

function place(match, team, x, y, rot) {
  const stone = makeStone(team, x, y);
  stone.crossedHog = true;
  stone.rot = rot;
  match.stones.push(stone);
  return stone;
}

function setScores(match, you, ai) {
  match.scores[0] = you;
  match.scores[1] = ai;
}

export function buildScene(name, match, view) {
  match.stones = [];
  match.trail = [];
  match.live = null;
  match.sceneSweep = false;
  match.winner = -1;

  if (name === 'play') {
    match.end = 3;
    setScores(match, [2, 0, null, null, null, null], [0, 1, null, null, null, null]);
    match.lastEnd = { end: 2, scorer: 1, points: 1 };
    match.hammer = 0;
    place(match, 1, -1.3, 14.6, 0.4);
    place(match, 1, -1.5, 7.6, 1.2);
    place(match, 1, 1.9, 8.3, 2.1);
    place(match, 1, 3.4, 11.8, 0.9);
    place(match, 1, -3.8, 22.6, 1.7);
    place(match, 0, 0.7, 6.9, 0.2);
    place(match, 0, -2.6, 9.8, 1.4);
    place(match, 0, 0.2, 13.9, 2.6);
    place(match, 0, 2.8, 16.9, 0.7);
    const live = makeStone(0, 0.55, 24.5);
    throwStone(live, 0.012, 6.4, 1);
    match.stones.push(live);
    match.live = live;
    match.thrown = 10;
    match.phase = 'slide';
    match.sceneSweep = true;
    for (let i = 0; i < 26; i++) {
      match.trail.push({ x: 0.1 + i * 0.018, y: 33 - i * 0.33, age: 1.2 - i * 0.04 });
    }
    view.playerCurl = 1;
  } else if (name === 'house') {
    match.end = 5;
    setScores(match, [2, 0, 1, 2, null, null], [0, 1, 2, 0, null, null]);
    match.lastEnd = { end: 4, scorer: 0, points: 2 };
    match.hammer = 1;
    place(match, 0, 0.5, 6.6, 0.3);
    place(match, 1, -0.8, 6.1, 1.1);
    place(match, 0, -1.7, 7.9, 2.0);
    place(match, 1, 1.6, 8.6, 0.8);
    place(match, 0, 2.9, 9.4, 1.5);
    place(match, 1, -3.1, 10.2, 2.4);
    place(match, 0, -0.3, 11.5, 0.5);
    place(match, 1, 1.2, 14.9, 1.9);
    place(match, 0, -2.2, 15.8, 2.8);
    place(match, 1, 4.1, 19.5, 0.1);
    place(match, 0, 5.2, 21.3, 1.3);
    place(match, 1, -5.0, 17.9, 2.2);
    match.thrown = 12;
    match.phase = 'aim';
    view.aimAngle = 0.03;
    view.playerCurl = 1;
  } else if (name === 'score') {
    match.end = 6;
    setScores(match, [2, 0, 1, 2, 0, 3], [0, 1, 2, 0, 2, 0]);
    match.lastEnd = { end: 6, scorer: 0, points: 3 };
    match.hammer = 1;
    place(match, 0, 0.4, 6.7, 0.6);
    place(match, 0, -1.2, 7.8, 1.8);
    place(match, 0, 1.8, 9.0, 2.5);
    place(match, 1, -0.6, 8.9, 0.9);
    place(match, 1, 2.6, 11.0, 1.6);
    match.thrown = 16;
    match.phase = 'matchOver';
    match.winner = 0;
  }
}
