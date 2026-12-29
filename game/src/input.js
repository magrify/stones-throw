// Stone's Throw — mouse and keyboard: aim, charge the weight, throw, sweep.
//
// Move the mouse to aim. Hold the mouse button (or SPACE) to charge the
// weight meter, let go to throw. While your stone runs, hold the button or
// SPACE to sweep it. The handle is picked with the CURL buttons or A and D;
// F changes the game speed, M the sound, R restarts the match.

import { PHYSICS, SHEET, toPx } from './config.js';

const MAX_AIM = 0.26;

export class Input {
  constructor(canvas, view, hooks) {
    this.canvas = canvas;
    this.view = view;
    this.hooks = hooks;
    this.chargeT = 0;
    this.charging = false;
    this.spaceHeld = false;

    canvas.addEventListener('mousemove', (e) => this.onMove(e));
    canvas.addEventListener('mousedown', (e) => this.onDown(e));
    window.addEventListener('mouseup', () => this.onUp());
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
  }

  pos(e) {
    const rect = this.canvas.getBoundingClientRect();
    return [
      (e.clientX - rect.left) * (this.canvas.width / rect.width),
      (e.clientY - rect.top) * (this.canvas.height / rect.height),
    ];
  }

  onMove(e) {
    const { match } = this.view;
    if (!match || (match.phase !== 'aim' && match.phase !== 'charge')) return;
    if (match.currentTeam() !== 0) return;
    const [mx, my] = this.pos(e);
    const [sx, sy] = toPx(0, SHEET.releaseY);
    const angle = Math.atan2(mx - sx, sy - my);
    this.view.aimAngle = Math.max(-MAX_AIM, Math.min(MAX_AIM, angle));
  }

  hitButton(x, y) {
    for (const [id, box] of Object.entries(this.view.hitBoxes)) {
      if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) return id;
    }
    return null;
  }

  pressButton(id) {
    const view = this.view;
    if (id === 'curlL') view.playerCurl = -1;
    else if (id === 'curlS') view.playerCurl = 0;
    else if (id === 'curlR') view.playerCurl = 1;
    else if (id === 'speed') view.speedMul = view.speedMul === 1 ? 2 : view.speedMul === 2 ? 3 : 1;
    else if (id === 'sound') this.hooks.toggleMute();
    else if (id === 'restart') this.hooks.restart();
  }

  onDown(e) {
    this.hooks.ensureAudio();
    const [mx, my] = this.pos(e);
    const id = this.hitButton(mx, my);
    if (id) {
      this.pressButton(id);
      return;
    }
    const { match } = this.view;
    if (match.phase === 'title') {
      this.hooks.startGame();
    } else if (match.phase === 'aim' && match.currentTeam() === 0) {
      this.charging = true;
      this.chargeT = 0;
      match.phase = 'charge';
    } else if (match.phase === 'slide' && match.live && match.live.team === 0) {
      this.view.sweepHeld = true;
    }
  }

  onUp() {
    const { match } = this.view;
    if (this.charging && match && match.phase === 'charge') {
      const power = this.power();
      const speed = PHYSICS.minThrowSpeed + power * (PHYSICS.maxThrowSpeed - PHYSICS.minThrowSpeed);
      this.hooks.throw(this.view.aimAngle, speed, this.view.playerCurl);
    }
    this.charging = false;
    this.view.sweepHeld = false;
  }

  onKey(e, down) {
    const { match } = this.view;
    if (e.code === 'Space') {
      e.preventDefault();
      if (down && !this.spaceHeld) {
        this.spaceHeld = true;
        this.hooks.ensureAudio();
        if (match.phase === 'title') this.hooks.startGame();
        else if (match.phase === 'aim' && match.currentTeam() === 0) {
          this.charging = true;
          this.chargeT = 0;
          match.phase = 'charge';
        } else if (match.phase === 'slide' && match.live && match.live.team === 0) {
          this.view.sweepHeld = true;
        }
      } else if (!down) {
        this.spaceHeld = false;
        this.onUp();
      }
      return;
    }
    if (!down) return;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.view.playerCurl = -1;
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') this.view.playerCurl = 1;
    else if (e.code === 'KeyS' || e.code === 'ArrowDown') this.view.playerCurl = 0;
    else if (e.code === 'KeyF') this.pressButton('speed');
    else if (e.code === 'KeyM') this.hooks.toggleMute();
    else if (e.code === 'KeyR') this.hooks.restart();
  }

  /** The charged weight, 0 to 1, ping-ponging so a held button stays fair. */
  power() {
    const t = this.chargeT % 2;
    return t < 1 ? t : 2 - t;
  }

  update(dt) {
    if (this.charging) {
      this.chargeT += dt / 1.05;
      this.view.chargePower = this.power();
    } else {
      this.view.chargePower = null;
    }
  }
}
