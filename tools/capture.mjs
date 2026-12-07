// Screenshot capture for the judged frames: drives the headless shell
// over CDP, loads each staged shot, waits until the game has really
// settled (frames advanced AND the HUD has rendered), then saves the
// frame as a quality-82 JPEG under screenshots/.
//
// Each shot gets a FRESH tab: reusing one tab across four heavy WebGL
// pages left later pages starved — their main threads stalled behind
// the previous page's context, the readiness probe timed out, and the
// screenshots landed on early frames with no HUD yet. A clean tab per
// shot settles in seconds, every time.
//
// Usage: node tools/capture.mjs [cover|orbit|chart|surface ...]
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const CHROME = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const NAMES = { cover: '1-cover.jpg', discovery: '2-orbit.jpg', chart: '3-chart.jpg', station: '4-surface.jpg', orbit: '2-orbit.jpg', surface: '4-surface.jpg' };
// Style variants of the chart (chartC, chartD) render the same staged
// frame through an alternate chart style and land in /tmp, so an
// experiment never overwrites a shipping screenshot.
const jobs = [];
for (const a of process.argv.slice(2)) {
  if (NAMES[a]) jobs.push({ shot: a, style: '', out: new URL(`../screenshots/${NAMES[a]}`, import.meta.url), name: NAMES[a] });
  else if (/^chart([CDEF])$/.test(a)) jobs.push({ shot: 'chart', style: a.slice(5), out: `/tmp/chart-${a.slice(5)}.jpg`, name: `chart-${a.slice(5)}.jpg` });
  else if (/^surface([12346])$/.test(a)) jobs.push({ shot: 'surface', surf: a.slice(7), out: `/tmp/surface-${a.slice(7)}.jpg`, name: `surface-${a.slice(7)}.jpg` });
  else if (/^hud([BC])$/.test(a)) jobs.push({ shot: 'cover', hud: a.slice(3), out: `/tmp/hud-${a.slice(3)}.jpg`, name: `hud-${a.slice(3)}.jpg` });
}
if (!jobs.length) for (const k of ['cover', 'discovery', 'chart', 'station']) jobs.push({ shot: k, style: '', out: new URL(`../screenshots/${NAMES[k]}`, import.meta.url), name: NAMES[k] });

const chrome = spawn(CHROME, ['--headless', '--disable-gpu-sandbox', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=9333', '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function wsUrl() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch('http://localhost:9333/json/version');
      const j = await r.json();
      if (j.webSocketDebuggerUrl) return j.webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('chrome did not start');
}

const url = await wsUrl();
const ws = new WebSocket(url);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    errors.push(d.exception?.description || d.text);
  }
});
const send = (method, params = {}, sessionId) => new Promise((res) => {
  const id = ++seq;
  pending.set(id, res);
  ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
});

for (const job of jobs) {
  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);
  await send('Page.navigate', { url: `http://localhost:8080/?shot=${job.shot}&seed=20261204${job.style ? `&chartstyle=${job.style}` : ''}${job.surf ? `&surfstyle=${job.surf}` : ''}${job.hud ? `&hudstyle=${job.hud}` : ''}` }, sessionId);
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) {
    const r = await send('Runtime.evaluate', {
      expression: `JSON.stringify({ f: window.__frameCount || 0, hud: document.getElementById('hud') ? document.getElementById('hud').children.length : 0 })`,
      returnByValue: true,
    }, sessionId);
    try {
      const v = JSON.parse(r.result.result.value);
      ready = v.f > 42 && v.hud > 0;
    } catch { /* page not up yet */ }
    if (!ready) await sleep(1000);
  }
  console.log(job.name, 'ready:', ready);
  const shotRes = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 }, sessionId);
  writeFileSync(job.out, Buffer.from(shotRes.result.data, 'base64'));
  console.log('captured', job.name);
  await send('Target.closeTarget', { targetId });
}
console.log('console errors:', errors.length ? errors.join(' | ').slice(0, 400) : 'none');
chrome.kill('SIGKILL');
process.exit(0);
