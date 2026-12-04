// Screenshot capture for Umbra Verge: drives the headless Chromium shell
// over CDP, loads each staged shot, waits for the scene to settle, and
// saves a JPEG at 1280x720. Run from the repo root: node tools/capture.mjs
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const CHROME = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const PORT = 9333;
const allShots = [
  ['1-cover.jpg', 'cover'],
  ['2-orbit.jpg', 'orbit'],
  ['3-chart.jpg', 'chart'],
  ['4-surface.jpg', 'surface'],
];
const only = process.argv[2];
const shots = only ? allShots.filter(([, s]) => s === only) : allShots;

const chrome = spawn(CHROME, [
  '--headless', '--disable-gpu-sandbox', '--no-sandbox',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${PORT}`, '--window-size=1280,720',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitWs() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://localhost:${PORT}/json/version`);
      const j = await res.json();
      if (j.webSocketDebuggerUrl) return j.webSocketDebuggerUrl;
    } catch {}
    await sleep(250);
  }
  throw new Error('chrome did not start');
}

const wsUrl = await waitWs();
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg.result);
    pending.delete(msg.id);
  }
});
function send(method, params = {}, sessionId) {
  return new Promise((resolve) => {
    const mid = ++id;
    pending.set(mid, resolve);
    ws.send(JSON.stringify({ id: mid, method, params, sessionId }));
  });
}

const target = await send('Target.createTarget', { url: 'about:blank' });
const session = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true });
const sid = session.sessionId;
await send('Page.enable', {}, sid);
await send('Runtime.enable', {}, sid);
const errors = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push(JSON.stringify(msg.params.args?.map((a) => a.value || a.description)));
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    errors.push('EXC: ' + (msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text));
  }
});

mkdirSync(new URL('../screenshots', import.meta.url), { recursive: true });
async function evaluate(expr) {
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true }, sid);
  return res?.result?.value;
}
for (const [file, shot] of shots) {
  await send('Page.navigate', { url: `http://localhost:8080/index.html?shot=${shot}&seed=20261204` }, sid);
  // Wait until the game has really run: enough frames for the chase
  // cameras to settle and the HUD to be populated, not a fixed sleep.
  let ready = false;
  for (let i = 0; i < 45 && !ready; i++) {
    await sleep(1000);
    const probe = await evaluate('({ f: window.__frameCount || 0, hud: (document.getElementById("hud")||{childElementCount:0}).childElementCount })');
    if (probe && probe.f > 42 && probe.hud > 0) ready = true;
  }
  console.log(shot, 'ready:', ready);
  await sleep(2500);
  let shotRes = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }, sid);
  if (!shotRes?.data) {
    await sleep(3000);
    shotRes = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }, sid);
  }
  writeFileSync(new URL(`../screenshots/${file}`, import.meta.url), Buffer.from(shotRes.data, 'base64'));
  console.log('captured', file);
}
console.log('console errors:', errors.length ? errors.slice(0, 8) : 'none');
ws.close();
chrome.kill();
process.exit(0);
