// Stone's Throw — the match: ends, turns, the hammer, scoring and removals.
//
// A Match owns the stones on the ice and the phase the game is in:
// title, aim, charge, slide, settle, aiWait, endSummary, matchOver.
// The browser shell drives it with update(dt) and reads its events for
// sound; the AI throws through the same startThrow as the player.

import { MATCH, SHEET, TEAMS } from './config.js';
import {
  allStopped, distanceToTee, inHouse, makeStone, stepStones, throwStone,
} from './physics.js';

export class Match {
  constructor(rng) {
    this.rng = rng;
    this.phase = 'title';
    this.end = 1;
    this.scores = TEAMS.map(() => Array(MATCH.ends).fill(null));
    this.hammer = 0; // You won the coin toss: Red holds the first hammer.
    this.stones = [];
    this.thrown = 0;
    this.live = null;
    this.sweeping = false;
    this.sceneSweep = false; // screenshot scenes keep the brooms out
    this.trail = [];
    this.lastEnd = null;
    this.winner = -1;
    this.timer = 0;
    this.events = [];
    this.aiSweepCheck = 0;
  }

  firstTeam() {
    return 1 - this.hammer;
  }

  currentTeam() {
    return this.thrown % 2 === 0 ? this.firstTeam() : this.hammer;
  }

  stonesLeft(team) {
    return MATCH.stonesPerTeam - this.thrownCount(team);
  }

  thrownCount(team) {
    let count = 0;
    for (let i = 0; i < this.thrown; i++) {
      const t = i % 2 === 0 ? this.firstTeam() : this.hammer;
      if (t === team) count++;
    }
    return count;
  }

  totals() {
    return this.scores.map((row) => row.reduce((sum, v) => sum + (v ?? 0), 0));
  }

  startThrow(angle, speed, curl) {
    const stone = makeStone(this.currentTeam(), 0, SHEET.releaseY);
    throwStone(stone, angle, speed, curl);
    this.stones.push(stone);
    this.live = stone;
    this.thrown++;
    this.phase = 'slide';
    this.events.push({ type: 'throw' });
  }

  update(dt) {
    if (this.phase === 'slide' && this.live) {
      const sweeping = this.sweeping || this.sceneSweep;
      const events = stepStones(this.stones, dt, this.live, sweeping);
      for (const e of events) this.events.push(e);
      if (sweeping && this.stones.includes(this.live)) {
        this.trail.push({ x: this.live.x, y: this.live.y - 0.9, age: 0 });
        if (this.trail.length > 90) this.trail.shift();
      }
      this.cull();
      if (allStopped(this.stones)) {
        this.phase = 'settle';
        this.timer = 0.35;
      }
    }
    for (const point of this.trail) point.age += dt;
    this.trail = this.trail.filter((p) => p.age < 1.8);

    if (this.phase === 'settle') {
      this.timer -= dt;
      if (this.timer <= 0) this.resolve();
    } else if (this.phase === 'aiWait') {
      this.timer -= dt;
      if (this.timer <= 0) this.events.push({ type: 'aiThrow' });
    } else if (this.phase === 'endSummary') {
      this.timer -= dt;
      if (this.timer <= 0) this.nextEnd();
    }
  }

  /** Stones that left the sheet entirely are out of the game at once. */
  cull() {
    this.stones = this.stones.filter((s) =>
      s.y > SHEET.backLineY - 1.6 && Math.abs(s.x) < SHEET.halfWidth + 1.6 && s.y < SHEET.length + 1.6);
  }

  resolve() {
    // A stone that never crossed the far hog line, and never touched a stone
    // in play, is removed; so is one resting past the back line or the side.
    this.stones = this.stones.filter((s) => {
      if (s.y + SHEET.stoneRadius < SHEET.backLineY) return false;
      if (Math.abs(s.x) - SHEET.stoneRadius > SHEET.halfWidth) return false;
      const short = s.y - SHEET.stoneRadius > SHEET.hogFarY;
      if (short && !s.crossedHog && !s.touchedPlay) return false;
      return true;
    });
    this.live = null;
    this.sweeping = false;
    if (this.thrown >= MATCH.stonesPerTeam * TEAMS.length) {
      this.scoreEnd();
    } else {
      this.phase = this.currentTeam() === 1 ? 'aiWait' : 'aim';
      this.timer = 0.9;
    }
  }

  scoreEnd() {
    const house = this.stones.filter(inHouse);
    const best = TEAMS.map((_, t) => {
      const mine = house.filter((s) => s.team === t).map(distanceToTee);
      return mine.length ? Math.min(...mine) : Infinity;
    });
    let scorer = -1;
    let points = 0;
    if (best[0] !== best[1]) {
      scorer = best[0] < best[1] ? 0 : 1;
      points = house.filter((s) => s.team === scorer && distanceToTee(s) < best[1 - scorer]).length;
    }
    TEAMS.forEach((_, t) => {
      this.scores[t][this.end - 1] = t === scorer ? points : 0;
    });
    if (scorer >= 0) this.hammer = 1 - scorer; // the hammer passes to the team that did not score
    this.lastEnd = { end: this.end, scorer, points };
    this.phase = 'endSummary';
    this.timer = 3.2;
    this.events.push({ type: 'endScored' });
  }

  nextEnd() {
    if (this.end >= MATCH.ends) {
      const totals = this.totals();
      this.winner = totals[0] === totals[1] ? -1 : totals[0] > totals[1] ? 0 : 1;
      this.phase = 'matchOver';
      return;
    }
    this.end++;
    this.stones = [];
    this.thrown = 0;
    this.live = null;
    this.trail = [];
    this.phase = this.firstTeam() === 1 ? 'aiWait' : 'aim';
    this.timer = 0.9;
  }
}
