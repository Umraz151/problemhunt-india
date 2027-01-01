const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9342;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const profile = path.join(os.tmpdir(), 'ph-chrome-cy-' + Date.now());
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 60; i++) { try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); target = list.find((t) => t.type === 'page'); if (target) break; } catch (e) {} await sleep(250); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const pending = new Map();
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); } };
  const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  for (const [w, h] of [[1440, 900], [1024, 768], [768, 900], [375, 760]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'http://localhost:4174/' });
    await sleep(2400);
    const first = await evaluate(`(() => {
      const c = document.querySelector('.hcard-1'); const b = c.getBoundingClientRect();
      const s = document.querySelector('.search-form').getBoundingClientRect();
      const t = document.querySelector('.try-row').getBoundingClientRect();
      const btn = document.querySelector('.search-form button').getBoundingClientRect();
      const h1 = document.querySelector('.hero h1').getBoundingClientRect();
      const grid = document.querySelector('.hero-grid').getBoundingClientRect();
      return { title: c.querySelector('.hc-title').textContent, cardH: Math.round(b.height), cardOverflow: c.scrollHeight > c.clientHeight + 1, h1H: Math.round(h1.height), h1W: Math.round(h1.width), gridH: Math.round(grid.height), searchBottom: Math.round(s.bottom), tryBottom: Math.round(t.bottom), btnBottom: Math.round(btn.bottom), vh: innerHeight, hOverflow: document.documentElement.scrollWidth > innerWidth + 1 };
    })()`);
    console.log(w, 'initial', JSON.stringify(first));
    if (w === 1440 || w === 375) {
      const seen = [];
      for (let i = 0; i < 4; i++) {
        await sleep(3700);
        const t = await evaluate(`(() => { const c = document.querySelector('.hcard-1'); const b = c.getBoundingClientRect(); return { title: c.querySelector('.hc-title').textContent.slice(0, 40), href: c.getAttribute('href'), cls: c.className, h: Math.round(b.height), overflow: c.scrollHeight > c.clientHeight + 1 }; })()`);
        seen.push(t);
      }
      console.log(w, 'cycle', JSON.stringify(seen));
    }
  }
  // check all top 8 card heights by cranking through cycle quickly
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'http://localhost:4174/' });
  await sleep(2200);
  const heights = [];
  for (let i = 0; i < 8; i++) {
    const t = await evaluate(`(() => { const c = document.querySelector('.hcard-1'); const b = c.getBoundingClientRect(); return { title: c.querySelector('.hc-title').textContent.slice(0, 28), h: Math.round(b.height), sw: c.scrollWidth, cw: c.clientWidth, sh: c.scrollHeight, ch: c.clientHeight }; })()`);
    heights.push(t);
    await sleep(3600);
  }
  console.log('heights', JSON.stringify(heights, null, 1));
  ws.close(); chrome.kill();
})().catch((e) => { console.error(e); process.exit(1); });
