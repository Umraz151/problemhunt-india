const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9339;
const OUT = process.argv[2] || path.join(os.tmpdir(), 'ph-views');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const profile = path.join(os.tmpdir(), 'ph-chrome-cv-' + Date.now());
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

  for (const [w, h] of [[1440, 900], [1024, 768], [375, 760]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'http://localhost:4174/' });
    await sleep(2600);
    // home top screenshot (hero)
    const home = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    fs.writeFileSync(path.join(OUT, `home-${w}.jpg`), Buffer.from(home.data, 'base64'));
    // match form
    await evaluate(`(async () => { location.hash = '#/match'; await new Promise(r => setTimeout(r, 1200)); return 1; })()`);
    await sleep(500);
    const form = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    fs.writeFileSync(path.join(OUT, `form-${w}.jpg`), Buffer.from(form.data, 'base64'));
    // select + submit
    await evaluate(`(async () => {
      const click = (sel) => { const el = document.querySelector(sel); if (el) el.click(); return !!el; };
      click('[data-mgroup="persona"][data-mvalue="student"]');
      click('[data-mgroup="skills"][data-mvalue="code"]');
      await new Promise(r => setTimeout(r, 250));
      const s = document.querySelector('#match-submit'); if (s) s.click();
      await new Promise(r => setTimeout(r, 2600));
      return 1;
    })()`);
    await sleep(500);
    // scroll to also worth a look
    await evaluate(`(() => { const h = [...document.querySelectorAll('.section-head h2')].find(x => x.textContent.includes('Also worth')); if (h) h.scrollIntoView({ block: 'start' }); window.scrollBy(0, -90); return scrollY; })()`);
    await sleep(500);
    const match = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    fs.writeFileSync(path.join(OUT, `results-${w}.jpg`), Buffer.from(match.data, 'base64'));
    const info = await evaluate(`(() => {
      const cards = [...document.querySelectorAll('#match-grid .card')];
      const rows = cards.map(c => {
        const b = c.getBoundingClientRect();
        return { h: Math.round(b.height), top: Math.round(b.top), left: Math.round(b.left), w: Math.round(b.width) };
      });
      return { count: cards.length, rows, scrollW: document.documentElement.scrollWidth, vw: innerWidth };
    })()`);
    console.log(w, JSON.stringify(info));
  }
  ws.close(); chrome.kill();
})().catch((e) => { console.error(e); process.exit(1); });
