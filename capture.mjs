// Capture the Stone's Throw screenshots and play-test a real throw.
//
// Serves the game with serve.ts, drives a Chromium over CDP (Node's
// built-in WebSocket), saves the three scene renders into screenshots/,
// then plays the opening of a real match with dispatched mouse events:
// click through the title, wait out the AI's first stone, aim, charge and
// throw. Set CHROME to the browser binary if it is not on the default
// path below.
//
// Usage: node capture.mjs [port]

import { spawn } from 'node:child_process';
import { writeFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.argv[2] || 8941);
const CHROME = process.env.CHROME || '/home/hatch/.cache/ms-playwright/chromium-1228/chrome-linux64/chrome';
const DEBUG_PORT = 9342;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn('node', ['serve.ts', '--port', String(port)], { cwd: root, stdio: 'pipe' });
server.stderr.on('data', (d) => console.log('[serve-err]', String(d).trim()));
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${DEBUG_PORT}`, '--window-size=1280,800', '--no-sandbox',
  '--hide-scrollbars', 'about:blank',
], { stdio: 'pipe' });

async function waitJson(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url); if (r.ok) return await r.json(); } catch {}
    await sleep(250);
  }
  throw new Error(`no answer from ${url}`);
}

let msgId = 0;
let ws;
const pending = new Map();
const pageErrors = [];
function send(method, params = {}) {
  const id = ++msgId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) {
    throw new Error(`page evaluate failed: ${res.result.exceptionDetails.text}`);
  }
  return res.result?.result?.value;
}

async function mouse(type, x, y) {
  await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
}

async function shot(url, file, waitMs) {
  await send('Page.navigate', { url });
  await sleep(waitMs);
  const res = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
  const path = join(root, 'screenshots', file);
  writeFileSync(path, Buffer.from(res.result.data, 'base64'));
  console.log(file, statSync(path).size, 'bytes');
}

async function waitFor(expression, timeoutMs, label) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await evaluate(expression)) return;
    await sleep(400);
  }
  throw new Error(`timed out waiting for ${label}`);
}

try {
  await waitJson(`http://localhost:${DEBUG_PORT}/json/version`);
  const target = await fetch(`http://localhost:${DEBUG_PORT}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  ws.onmessage = (msg) => {
    const data = JSON.parse(msg.data);
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(new Error(`${data.error.message}`));
      else resolve(data);
    } else if (data.method === 'Runtime.exceptionThrown') {
      pageErrors.push(data.params.exceptionDetails?.exception?.description || data.params.exceptionDetails?.text);
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

  const base = `http://localhost:${port}`;
  await shot(`${base}/?shot=play&seed=1`, '1-play.jpg', 1200);
  await shot(`${base}/?shot=house&seed=1`, '2-house.jpg', 700);
  await shot(`${base}/?shot=score&seed=1`, '3-score.jpg', 700);

  await send('Page.navigate', { url: `${base}/` });
  await sleep(600);
  await waitFor(`!!window.__game`, 5000, 'game boot');
  await mouse('mousePressed', 640, 400);
  await mouse('mouseReleased', 640, 400);
  await waitFor(
    `window.__game.view.match.phase === 'aim' && window.__game.view.match.currentTeam() === 0`,
    45000, "the player's first aim",
  );
  const thrownBefore = await evaluate(`window.__game.view.match.thrown`);
  await mouse('mouseMoved', 660, 260);
  await mouse('mousePressed', 660, 260);
  await sleep(520);
  await mouse('mouseReleased', 660, 260);
  await sleep(1500);
  const state = await evaluate(`(() => {
    const m = window.__game.view.match;
    const mine = m.stones.filter((s) => s.team === 0);
    return { thrown: m.thrown, myStones: mine.length, leadY: mine.length ? Math.min(...mine.map((s) => s.y)) : null };
  })()`);
  console.log('after player throw:', JSON.stringify(state));
  if (!(state.thrown > thrownBefore && state.myStones >= 1 && state.leadY < 41)) {
    throw new Error('the player throw did not put a stone up the sheet');
  }
  if (pageErrors.length) throw new Error(`page errors: ${pageErrors.join(' | ')}`);
  console.log('CAPTURE AND PLAY TEST PASSED');
} finally {
  try { ws?.close(); } catch {}
  chrome.kill();
  server.kill();
}
