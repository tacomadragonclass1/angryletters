// Headless Chrome rig (adapted from CVC Space Battle's shot.mjs).
// usage: node tools/test/drive.mjs <url> <steps.json>
//   steps: [{ "wait": ms } | { "eval": "js" } | { "shot": "out.png" } | { "mouse": [[down|move|up, x, y]] } | { "touch": [[start|move|end, x, y]] }]
// The page is run with ?mute. Prints console output, exceptions and eval results.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';

const [url, stepsFile] = process.argv.slice(2);
const steps = JSON.parse(readFileSync(stepsFile, 'utf8'));
const pw = `${homedir()}/.cache/ms-playwright`;
const dir = readdirSync(pw).filter((d) => d.startsWith('chromium-')).sort().pop();
const chrome = `${pw}/${dir}/chrome-linux64/chrome`;
const port = 9300 + Math.floor(Math.random() * 500);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--window-size=${process.env.WIN || '1600,900'}`,
  '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan',
  '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${process.env.TMPDIR || tmpdir()}/alshot-${port}`, 'about:blank'],
  { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 50; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const page = list.find((t) => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    break;
  } catch { await sleep(200); }
}
let id = 0; const pending = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
  if (d.method === 'Runtime.consoleAPICalled') console.log('[console.' + d.params.type + ']', d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 400));
  if (d.method === 'Runtime.exceptionThrown') console.log('[EXCEPTION]', d.params.exceptionDetails.exception?.description?.slice(0, 800));
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable'); await send('Page.enable');
// TOUCH=1: report a touchscreen, as a Chromebook does (Phaser only listens for touch if the device has it).
if (process.env.TOUCH) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Page.navigate', { url });
for (const s of steps) {
  if (s.wait) await sleep(s.wait);
  if (s.eval) {
    const r = await send('Runtime.evaluate', { expression: s.eval, awaitPromise: true, returnByValue: true });
    console.log('[eval]', JSON.stringify(r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description)?.slice(0, 3000));
  }
  // { "mouse": [[type, x, y], ...] } in CSS px; type = down|move|up
  if (s.mouse) for (const [type, x, y] of s.mouse) {
    const t = { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }[type];
    await send('Input.dispatchMouseEvent', { type: t, x, y, button: 'left', buttons: type === 'up' ? 0 : 1, clickCount: 1 });
    await sleep(40);
  }
  // { "touch": [[type, x, y], ...] }; type = start|move|end
  if (s.touch) for (const [type, x, y] of s.touch) {
    const t = { start: 'touchStart', move: 'touchMove', end: 'touchEnd' }[type];
    await send('Input.dispatchTouchEvent', { type: t, touchPoints: type === 'end' ? [] : [{ x, y }] });
    await sleep(40);
  }
  if (s.shot) {
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    if (shot.result) writeFileSync(s.shot, Buffer.from(shot.result.data, 'base64'));
  }
}
proc.kill();
process.exit(0);
