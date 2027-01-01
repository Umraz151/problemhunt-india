const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9334;
const URL = 'http://localhost:4174/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const profile = path.join(os.tmpdir(), 'ph-chrome-probe-' + Date.now());
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 60; i++) {
    try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); target = list.find((t) => t.type === 'page'); if (target) break; } catch (e) {}
    await sleep(250);
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const pending = new Map();
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); } };
  const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: Number(process.argv[2] || 375), height: 760, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: URL });
  await sleep(2800);
  const out = await evaluate(`(() => {
    const iw = innerWidth;
    const bad = [];
    document.querySelectorAll('*').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.width > 0 && (b.right > iw + 1 || b.left < -1)) {
        const cs = getComputedStyle(el);
        if (cs.position === 'fixed') return;
        // report ancestors chain briefly
        bad.push({ tag: el.tagName, cls: (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || '').toString().slice(0, 60), id: el.id, left: Math.round(b.left), right: Math.round(b.right), w: Math.round(b.width), pos: cs.position, overflowX: cs.overflowX });
      }
    });
    const html = document.documentElement;
    return { iw, scrollW: html.scrollWidth, bodyScrollW: document.body.scrollWidth, htmlOverflowX: getComputedStyle(html).overflowX, bodyOverflowX: getComputedStyle(document.body).overflowX, bad: bad.slice(0, 40) };
  })()`);
  console.log(JSON.stringify(out, null, 2));
  ws.close(); chrome.kill();
})().catch((e) => { console.error(e); process.exit(1); });
