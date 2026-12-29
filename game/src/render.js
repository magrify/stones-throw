// Stone's Throw — everything drawn: the sheet, the stones, the brooms, the
// scoreboard, the house cam and the overlays.
//
// One canvas, drawn fresh each frame from the match state. The sheet is
// seen from above with both houses, the hog lines and the hacks; the left
// panel is the scoreboard in the sport's own style (ends across, teams
// down, the hammer marked); the right panel carries the title, a magnified
// house cam, the weight meter, the handle buttons and the controls.

import { HOUSE_COLORS, MATCH, SHEET, TEAMS, VIEW, scaleX, scaleY, toPx } from './config.js';
import { distanceToTee, inHouse } from './physics.js';
import { makeRng } from './random.js';

// The ice's pebble, fixed once so it never shimmers between frames.
const pebble = (() => {
  const rng = makeRng(99);
  const dots = [];
  for (let i = 0; i < 700; i++) {
    dots.push({ x: rng.range(-SHEET.halfWidth, SHEET.halfWidth), y: rng.range(0, SHEET.length), r: rng.range(0.5, 1.6), a: rng.range(0.03, 0.10) });
  }
  return dots;
})();

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawHouse(ctx, teeY, alpha) {
  const [cx, cy] = toPx(0, teeY);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < SHEET.houseRadii.length; i++) {
    ellipse(ctx, cx, cy, SHEET.houseRadii[i] * scaleX, SHEET.houseRadii[i] * scaleY, HOUSE_COLORS[i]);
  }
  ellipse(ctx, cx, cy, 3.4, 2.4, '#c0392b');
  ctx.restore();
}

function drawSheet(ctx) {
  const { sheetX, sheetY, sheetW, sheetH } = VIEW;
  ctx.fillStyle = '#1b2839';
  roundRect(ctx, sheetX - 10, sheetY - 10, sheetW + 20, sheetH + 20, 14);
  ctx.fill();
  const ice = ctx.createLinearGradient(0, sheetY, 0, sheetY + sheetH);
  ice.addColorStop(0, '#dcecf4');
  ice.addColorStop(0.5, '#eaf4f9');
  ice.addColorStop(1, '#d5e7f0');
  ctx.fillStyle = ice;
  roundRect(ctx, sheetX, sheetY, sheetW, sheetH, 8);
  ctx.fill();
  ctx.save();
  roundRect(ctx, sheetX, sheetY, sheetW, sheetH, 8);
  ctx.clip();
  for (const dot of pebble) {
    const [x, y] = toPx(dot.x, dot.y);
    ellipse(ctx, x, y, dot.r, dot.r * 0.7, `rgba(255,255,255,${dot.a + 0.05})`);
  }
  // Lines.
  const line = (y, color, hUnits) => {
    const [, py] = toPx(0, y);
    ctx.fillStyle = color;
    ctx.fillRect(sheetX, py - (hUnits * scaleY) / 2, sheetW, hUnits * scaleY);
  };
  ctx.fillStyle = 'rgba(35,70,100,0.20)';
  const [cx] = toPx(0, 0);
  ctx.fillRect(cx - 1, sheetY, 2, sheetH);
  line(SHEET.backLineY, 'rgba(35,70,100,0.55)', 0.14);
  line(SHEET.length - SHEET.backLineY, 'rgba(35,70,100,0.55)', 0.14);
  line(SHEET.teeY, 'rgba(35,70,100,0.55)', 0.14);
  line(SHEET.nearTeeY, 'rgba(35,70,100,0.35)', 0.14);
  line(SHEET.hogFarY, '#c0392b', 0.30);
  line(SHEET.hogNearY, '#c0392b', 0.30);
  drawHouse(ctx, SHEET.teeY, 1);
  drawHouse(ctx, SHEET.nearTeeY, 0.85);
  // Hacks.
  for (const side of [-0.85, 0.85]) {
    const [hx, hy] = toPx(side, SHEET.hackY);
    ctx.fillStyle = '#26313d';
    roundRect(ctx, hx - 7, hy - 3, 14, 6, 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTrail(ctx, match) {
  for (const p of match.trail) {
    const [x, y] = toPx(p.x, p.y);
    const fade = 1 - p.age / 1.8;
    ellipse(ctx, x, y, 13, 6, `rgba(140,190,220,${0.16 * fade})`);
    ellipse(ctx, x, y, 8, 3.5, `rgba(255,255,255,${0.20 * fade})`);
  }
}

function drawStone(ctx, stone, shot) {
  const [x, y] = toPx(stone.x, stone.y);
  const rx = SHEET.stoneRadius * scaleX;
  const ry = SHEET.stoneRadius * scaleY;
  ellipse(ctx, x + 2, y + 3, rx, ry, 'rgba(15,30,45,0.28)');
  const team = TEAMS[stone.team];
  ellipse(ctx, x, y, rx, ry, team.stoneDark);
  ellipse(ctx, x, y - 1, rx * 0.82, ry * 0.82, team.stone);
  ellipse(ctx, x - rx * 0.25, y - ry * 0.4, rx * 0.3, ry * 0.3, 'rgba(255,255,255,0.35)');
  ctx.save();
  ctx.translate(x, y - 1);
  ctx.rotate(stone.rot ?? 0);
  ctx.fillStyle = team.handle;
  roundRect(ctx, -rx * 0.62, -2.2, rx * 1.24, 4.4, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,25,30,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  if (shot) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx + 3.5, ry + 3.5, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#e8b93c';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawBrooms(ctx, match, time) {
  const live = match.live;
  if (!live || !match.stones.includes(live)) return;
  for (const side of [-1, 1]) {
    const sway = Math.sin(time * 24 + side * 1.7) * 0.22;
    const bx = live.x + side * 0.66 + sway;
    const by = live.y - 1.12;
    const [x, y] = toPx(bx, by);
    const [hx, hy] = toPx(bx + side * 0.55, by - 1.7);
    ctx.strokeStyle = '#8a5a24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway * 0.9);
    ctx.fillStyle = '#5d4020';
    roundRect(ctx, -12, -3.5, 24, 7, 3);
    ctx.fill();
    ctx.fillStyle = '#c8352c';
    ctx.fillRect(-12, -3.5, 24, 2.4);
    ctx.restore();
  }
}

function drawAim(ctx, view) {
  const { match, aimAngle } = view;
  const [sx, sy] = toPx(0, SHEET.releaseY);
  const ex = Math.sin(aimAngle) * 25;
  const ey = SHEET.releaseY - Math.cos(aimAngle) * 25;
  const [px, py] = toPx(ex, ey);
  ctx.save();
  ctx.strokeStyle = view.chargePower === null ? 'rgba(200,140,20,0.85)' : 'rgba(220,60,40,0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(px, py);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.ellipse(px, py, 12, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  const stone = { team: match.currentTeam(), x: 0, y: SHEET.releaseY, rot: 0.6 };
  drawStone(ctx, stone, false);
}

function hammerGlyph(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.55);
  ctx.fillStyle = '#9a6a2f';
  ctx.fillRect(-1.6, -3, 3.2, 13);
  ctx.fillStyle = '#5b6a76';
  roundRect(ctx, -7.5, -8.5, 15, 6.5, 2);
  ctx.fill();
  ctx.restore();
}

function drawScoreboard(ctx, view) {
  const { match } = view;
  const x = VIEW.panelLeftX;
  const w = VIEW.panelLeftW;
  ctx.fillStyle = '#141e2c';
  roundRect(ctx, x, 16, w, 300, 10);
  ctx.fill();
  ctx.fillStyle = '#e8eef4';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('SCOREBOARD', x + 18, 46);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#8fa5ba';
  ctx.fillText('ENDS', x + 158, 46);

  const colX = (i) => x + 158 + i * 35;
  const totals = match.totals();
  for (let e = 0; e < MATCH.ends; e++) {
    if (e === match.end - 1 && match.phase !== 'matchOver') {
      ctx.fillStyle = 'rgba(232,185,60,0.16)';
      roundRect(ctx, colX(e) - 4, 58, 33, 92, 5);
      ctx.fill();
    }
    ctx.fillStyle = '#8fa5ba';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(e + 1), colX(e) + 12, 74);
  }
  ctx.fillStyle = '#8fa5ba';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TOT', x + w - 26, 74);
  ctx.textAlign = 'left';

  TEAMS.forEach((team, t) => {
    const ry = 108 + t * 44;
    ctx.fillStyle = team.stone;
    roundRect(ctx, x + 18, ry - 14, 16, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#e8eef4';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(team.name.toUpperCase(), x + 42, ry);
    if (match.hammer === t && match.phase !== 'matchOver') hammerGlyph(ctx, x + 128, ry - 4);
    ctx.font = '15px system-ui, sans-serif';
    for (let e = 0; e < MATCH.ends; e++) {
      const v = match.scores[t][e];
      ctx.fillStyle = v === null ? '#43536a' : '#e8eef4';
      ctx.textAlign = 'center';
      ctx.fillText(v === null ? '–' : String(v), colX(e) + 12, ry);
    }
    ctx.fillStyle = '#e8b93c';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(totals[t]), x + w - 26, ry);
    ctx.textAlign = 'left';
    ctx.font = '15px system-ui, sans-serif';
  });

  ctx.fillStyle = '#e8eef4';
  ctx.font = '700 24px system-ui, sans-serif';
  const headline = match.phase === 'matchOver'
    ? 'FULL TIME'
    : `END ${match.end} OF ${MATCH.ends}`;
  ctx.fillText(headline, x + 18, 196);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#aebfd2';
  if (match.phase === 'matchOver') {
    const totals2 = match.totals();
    ctx.fillText(`Final score  You ${totals2[0]} — ${totals2[1]} Rink AI`, x + 18, 222);
  } else if ((match.phase === 'slide' || match.phase === 'settle') && match.live) {
    const team = TEAMS[match.live.team];
    const stoneNo = match.thrownCount(match.live.team);
    ctx.fillText(`${team.name} stone ${stoneNo} of ${MATCH.stonesPerTeam} is away`, x + 18, 222);
    if (match.lastEnd) {
      const le = match.lastEnd;
      ctx.fillText(
        le.scorer < 0 ? `End ${le.end}: blank end, no score` : `End ${le.end}: ${TEAMS[le.scorer].name} scored ${le.points}`,
        x + 18, 244,
      );
    }
  } else {
    const team = TEAMS[match.currentTeam()];
    const stoneNo = match.thrownCount(match.currentTeam()) + 1;
    const who = match.phase === 'aiWait' || match.currentTeam() === 1 ? 'Rink AI to throw' : 'Your throw';
    ctx.fillText(`${who} · ${team.name} stone ${Math.min(stoneNo, MATCH.stonesPerTeam)} of ${MATCH.stonesPerTeam}`, x + 18, 222);
    if (match.lastEnd) {
      const le = match.lastEnd;
      ctx.fillText(
        le.scorer < 0 ? `End ${le.end}: blank end, no score` : `End ${le.end}: ${TEAMS[le.scorer].name} scored ${le.points}`,
        x + 18, 244,
      );
    }
  }

  // Stones left, as pips.
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#8fa5ba';
  ctx.fillText('STONES LEFT THIS END', x + 18, 274);
  TEAMS.forEach((team, t) => {
    for (let i = 0; i < MATCH.stonesPerTeam; i++) {
      const px = x + 18 + i * 22;
      const left = i < match.stonesLeft(t);
      ellipse(ctx, px + 7, 290 + t * 18, 7, 5.5, left ? team.stone : 'rgba(120,140,160,0.25)');
    }
  });
}

function drawHouseCam(ctx, view) {
  const { match } = view;
  const x = VIEW.panelRightX;
  const y = 84;
  const w = VIEW.panelRightW;
  const h = 296;
  ctx.save();
  roundRect(ctx, x, y, w, h, 10);
  ctx.clip();
  const camScale = 34;
  const cam = (sx, sy) => [x + w / 2 + sx * camScale, y + h / 2 + (sy - (SHEET.teeY + 0.5)) * camScale];
  const ice = ctx.createLinearGradient(0, y, 0, y + h);
  ice.addColorStop(0, '#dcecf4');
  ice.addColorStop(1, '#e8f3f8');
  ctx.fillStyle = ice;
  ctx.fillRect(x, y, w, h);
  for (let i = 0; i < SHEET.houseRadii.length; i++) {
    const [cx, cy] = cam(0, SHEET.teeY);
    ellipse(ctx, cx, cy, SHEET.houseRadii[i] * camScale, SHEET.houseRadii[i] * camScale, HOUSE_COLORS[i]);
  }
  const [bx, by] = cam(0, SHEET.backLineY);
  ctx.fillStyle = 'rgba(35,70,100,0.5)';
  ctx.fillRect(x, by - 1, w, 2);
  const [tx, ty] = cam(0, SHEET.teeY);
  ctx.fillRect(x, ty - 1, w, 2);
  for (const stone of match.stones) {
    const [sx, sy] = cam(stone.x, stone.y);
    if (sx < x - 20 || sx > x + w + 20 || sy < y - 20 || sy > y + h + 20) continue;
    const r = SHEET.stoneRadius * camScale;
    ellipse(ctx, sx + 2, sy + 3, r, r, 'rgba(15,30,45,0.28)');
    ellipse(ctx, sx, sy, r, r, TEAMS[stone.team].stoneDark);
    ellipse(ctx, sx, sy - 1, r * 0.8, r * 0.8, TEAMS[stone.team].stone);
    ctx.fillStyle = TEAMS[stone.team].handle;
    roundRect(ctx, sx - r * 0.6, sy - 2.5, r * 1.2, 5, 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#2a3a4e';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.fillStyle = '#141e2c';
  roundRect(ctx, x + 10, y + 10, 108, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#e8eef4';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('HOUSE CAM', x + 20, y + 27);
}

function button(ctx, view, id, x, y, w, h, label, active) {
  ctx.fillStyle = active ? '#e8b93c' : '#223146';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = active ? '#1a2432' : '#dbe6f0';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 5);
  ctx.textAlign = 'left';
  view.hitBoxes[id] = { x, y, w, h };
}

function drawControls(ctx, view) {
  const { match } = view;
  const x = VIEW.panelRightX;
  const w = VIEW.panelRightW;
  ctx.fillStyle = '#f2f6fa';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText("STONE'S THROW", x, 48);
  ctx.fillStyle = '#7e93a9';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('A  C U R L I N G  G A M E', x, 70);

  drawHouseCam(ctx, view);

  // Weight meter.
  const wy = 404;
  ctx.fillStyle = '#aebfd2';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('WEIGHT', x, wy);
  ctx.fillStyle = '#223146';
  roundRect(ctx, x, wy + 10, w, 24, 6);
  ctx.fill();
  const power = view.chargePower ?? 0;
  if (power > 0) {
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#57b25e');
    grad.addColorStop(0.55, '#e8b93c');
    grad.addColorStop(1, '#c8352c');
    ctx.fillStyle = grad;
    roundRect(ctx, x, wy + 10, w * power, 24, 6);
    ctx.fill();
  }
  ctx.fillStyle = '#8fa5ba';
  ctx.font = '11px system-ui, sans-serif';
  for (const [p, label] of [[0.31, 'GUARD'], [0.47, 'DRAW'], [0.93, 'TAKEOUT']]) {
    const mx = x + w * p;
    ctx.fillRect(mx - 1, wy + 8, 2, 28);
    ctx.textAlign = 'center';
    ctx.fillText(label, mx, wy + 52);
  }
  ctx.textAlign = 'left';

  // Handle buttons.
  const hy = wy + 66;
  button(ctx, view, 'curlL', x, hy, 132, 42, '◀ CURL', view.playerCurl === -1);
  button(ctx, view, 'curlS', x + 144, hy, 132, 42, 'STRAIGHT', view.playerCurl === 0);
  button(ctx, view, 'curlR', x + 288, hy, 132, 42, 'CURL ▶', view.playerCurl === 1);
  // Speed, sound, restart.
  const by = hy + 56;
  button(ctx, view, 'speed', x, by, 132, 42, `SPEED ${view.speedMul}×`, false);
  button(ctx, view, 'sound', x + 144, by, 132, 42, view.muted ? 'SOUND OFF' : 'SOUND ON', false);
  button(ctx, view, 'restart', x + 288, by, 132, 42, 'RESTART', false);

  ctx.fillStyle = '#93a8bd';
  ctx.font = '14px system-ui, sans-serif';
  const help = [
    'Move the mouse to aim your stone.',
    'Hold the mouse button to set the weight,',
    'let go to throw it.',
    'Hold the button or SPACE while your stone',
    'runs to sweep: straighter and farther.',
    'The hammer throws last. It passes to the',
    'team that did not score the end.',
  ];
  help.forEach((lineText, i) => ctx.fillText(lineText, x, by + 78 + i * 21));
  void match;
}

function drawOverlay(ctx, view) {
  const { match, time } = view;
  const { sheetX, sheetY, sheetW, sheetH } = VIEW;
  const cx = sheetX + sheetW / 2;
  if (match.phase === 'title') {
    ctx.fillStyle = 'rgba(8,13,22,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#f2f6fa';
    ctx.font = '700 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText("STONE'S THROW", 640, 330);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#c7d5e2';
    ctx.fillText('Six ends. Eight stones a side. The last stone is the hammer.', 640, 372);
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillStyle = Math.sin(time * 3) > -0.3 ? '#e8b93c' : '#9a7a24';
    ctx.fillText('CLICK TO PLAY', 640, 440);
    ctx.textAlign = 'left';
  } else if (match.phase === 'endSummary' && match.lastEnd) {
    const le = match.lastEnd;
    ctx.fillStyle = 'rgba(10,17,28,0.88)';
    roundRect(ctx, cx - 220, sheetY + sheetH / 2 - 62, 440, 124, 12);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fa5ba';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`END ${le.end}`, cx, sheetY + sheetH / 2 - 28);
    ctx.fillStyle = '#f2f6fa';
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.fillText(
      le.scorer < 0 ? 'BLANK END' : `${TEAMS[le.scorer].name.toUpperCase()} SCORE ${le.points}`,
      cx, sheetY + sheetH / 2 + 12,
    );
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#c7d5e2';
    ctx.fillText(
      le.scorer < 0 ? 'No score. The hammer stays put.' : `The hammer passes to ${TEAMS[1 - le.scorer].name}.`,
      cx, sheetY + sheetH / 2 + 40,
    );
    ctx.textAlign = 'left';
  } else if (match.phase === 'matchOver') {
    ctx.fillStyle = 'rgba(8,13,22,0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const totals = match.totals();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fa5ba';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText('FULL TIME', 640, 318);
    ctx.fillStyle = '#f2f6fa';
    ctx.font = '700 52px system-ui, sans-serif';
    ctx.fillText(`YOU ${totals[0]} — ${totals[1]} RINK AI`, 640, 380);
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillStyle = '#c7d5e2';
    ctx.fillText(
      match.winner === 0 ? 'You take the match. The rink is yours tonight.'
        : match.winner === 1 ? 'The Rink AI takes it. Ask for a rematch.'
          : 'All square after six ends.',
      640, 424,
    );
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillStyle = '#e8b93c';
    ctx.fillText('Press RESTART to play again', 640, 466);
    ctx.textAlign = 'left';
  }
}

export function draw(ctx, view) {
  const { match, time } = view;
  view.hitBoxes = {};
  ctx.fillStyle = '#0d1420';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawSheet(ctx);
  drawTrail(ctx, match);
  const house = match.stones.filter(inHouse);
  let shotStone = null;
  let shotDist = Infinity;
  for (const s of house) {
    const d = distanceToTee(s);
    if (d < shotDist) { shotDist = d; shotStone = s; }
  }
  for (const stone of match.stones) drawStone(ctx, stone, stone === shotStone);
  if ((match.sweeping || match.sceneSweep) && match.phase === 'slide') drawBrooms(ctx, match, time);
  if ((match.phase === 'aim' || match.phase === 'charge') && match.currentTeam() === 0) drawAim(ctx, view);
  drawScoreboard(ctx, view);
  drawControls(ctx, view);
  drawOverlay(ctx, view);
}
