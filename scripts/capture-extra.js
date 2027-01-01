const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9341;
const OUT = process.argv[2] || path.join(os.tmpdir(), 'ph-extra');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const profile = path.join(os.tmpdir(), 'ph-chrome-ex-' + Date.now());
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
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'http://localhost:4174/' });
  await sleep(2800);
  const full = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80, clip: { x: 0, y: 0, width: 1440, height: 1900, scale: 1 } });
  fs.writeFileSync(path.join(OUT, 'home-full-1440.jpg'), Buffer.from(full.data, 'base64'));
  const heroInfo = await evaluate(`(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), bottom: Math.round(b.bottom) }; };
    const buttons = [...document.querySelectorAll('.hero button, .hero a.btn')].map(e => { const b = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 30), cls: e.className, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; });
    return { hero: r('.hero'), heroGrid: r('.hero-grid'), search: r('.search-form'), tryRow: r('.try-row'), buttons, scrollH: document.documentElement.scrollHeight };
  })()`);
  console.log('hero', JSON.stringify(heroInfo, null, 2));
  await evaluate(`(async () => { location.hash = '#/match'; await new Promise(r => setTimeout(r, 1200)); return 1; })()`);
  await sleep(400);
  const formInfo = await evaluate(`(() => {
    const r = (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), bottom: Math.round(b.bottom) }; };
    const cards = [...document.querySelectorAll('.q-step')].map(c => ({ rect: r(c), title: c.querySelector('.q-title')?.textContent.trim(), opts: c.querySelectorAll('.opt').length, optH: [...c.querySelectorAll('.opt')].map(o => Math.round(o.getBoundingClientRect().height)) }));
    const btn = document.querySelector('#match-submit');
    return { cards, btn: r(btn), hint: r(document.querySelector('#match-hint')), vh: innerHeight };
  })()`);
  console.log('form', JSON.stringify(formInfo, null, 2));
  await evaluate(`(async () => {
    document.querySelector('[data-mgroup="persona"][data-mvalue="student"]').click();
    document.querySelector('[data-mgroup="skills"][data-mvalue="code"]').click();
    await new Promise(r => setTimeout(r, 250));
    document.querySelector('#match-submit').click();
    await new Promise(r => setTimeout(r, 2600));
    return 1;
  })()`);
  await sleep(500);
  const resTop = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  fs.writeFileSync(path.join(OUT, 'results-top-1440.jpg'), Buffer.from(resTop.data, 'base64'));
  ws.close(); chrome.kill();
})().catch((e) => { console.error(e); process.exit(1); });
