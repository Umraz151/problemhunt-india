const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9337;
const OUT = process.argv[2] || path.join(os.tmpdir(), 'ph-match-shots');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const profile = path.join(os.tmpdir(), 'ph-chrome-mf-' + Date.now());
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 60; i++) { try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); target = list.find((t) => t.type === 'page'); if (target) break; } catch (e) {} await sleep(250); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const pending = new Map(); const waiters = [];
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); } else if (m.method) { for (let i = waiters.length - 1; i >= 0; i--) if (waiters[i].method === m.method) { waiters[i].res(m.params); waiters.splice(i, 1); } } };
  const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const once = (method, timeout = 20000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout ' + method)), timeout); waiters.push({ method, res: (p) => { clearTimeout(t); res(p); } }); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
  await send('Page.enable'); await send('Runtime.enable');
  const report = {};
  for (const [w, h] of [[1440, 900], [1024, 768], [768, 900], [375, 760]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    const loaded = once('Page.loadEventFired');
    await send('Page.navigate', { url: 'http://localhost:4174/#/match' });
    await loaded.catch(() => {});
    await sleep(2200);
    // ensure on match form (fresh)
    await evaluate(`(async () => { if (!document.querySelector('.q-cards')) { location.hash = '#/match'; await new Promise(r => setTimeout(r, 1200)); } return 1; })()`);
    await sleep(600);
    const info = await evaluate(`(() => {
      const q = (s) => document.querySelector(s);
      const qa = (s) => [...document.querySelectorAll(s)];
      const r = (el) => { const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY), left: Math.round(b.left), right: Math.round(b.right) }; };
      const gap = (a, b) => Math.round(b.left - a.right);
      const cards = qa('.q-step');
      const gc = getComputedStyle(q('.q-cards'));
      const colWidths = gc.gridTemplateColumns.split(' ').map(v => Math.round(parseFloat(v)));
      const rowTops = cards.map(c => Math.round(c.getBoundingClientRect().top));
      const btn = q('#match-submit'), hint = q('#match-hint'), row = q('.match-submit-row');
      const bt = r(btn);
      const opts = qa('.opt');
      const clipped = opts.filter(o => o.scrollWidth > o.clientWidth + 1 || o.scrollHeight > o.clientHeight + 1).length;
      return {
        vw: innerWidth, vh: innerHeight,
        scrollW: document.documentElement.scrollWidth, hOverflow: document.documentElement.scrollWidth > innerWidth + 1,
        qCols: colWidths.length, colWidths, colGap: gc.columnGap, rowGap: gc.rowGap,
        cardCount: cards.length, rowTops, cardRects: cards.map(r),
        options: opts.length, optClipped: clipped,
        submit: { ...bt, centerOffset: Math.round((bt.left + bt.w / 2) - innerWidth / 2), belowCards: bt.top > Math.max(...cards.map(c => c.getBoundingClientRect().bottom)) },
        hint: hint ? r(hint) : null,
        submitRowDir: row ? getComputedStyle(row).flexDirection : null,
        submitRowAlign: row ? getComputedStyle(row).alignItems : null,
        submitVisibleNoScroll: bt.bottom <= innerHeight && bt.top >= 0,
        cardsVisibleNoScroll: cards.every(c => c.getBoundingClientRect().bottom <= innerHeight),
      };
    })()`);
    report['w' + w] = info;
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    fs.writeFileSync(path.join(OUT, `match-form-${w}.jpg`), Buffer.from(shot.data, 'base64'));
  }
  // also test option selection works and submit enabled on 1440
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(300);
  const flow = await evaluate(`(async () => {
    const click = (s) => document.querySelector(s).click();
    click('[data-mgroup="persona"][data-mvalue="student"]');
    click('[data-mgroup="skills"][data-mvalue="code"]');
    click('[data-mgroup="effort"][data-mvalue="medium"]');
    await new Promise(r => setTimeout(r, 200));
    const btn = document.querySelector('#match-submit');
    const enabled = !btn.disabled;
    const hint = document.querySelector('#match-hint').textContent;
    btn.click();
    await new Promise(r => setTimeout(r, 2800));
    return { enabled, hint, resultsShown: !!document.querySelector('.match-results') };
  })()`);
  report.flow = flow;
  console.log(JSON.stringify(report, null, 2));
  ws.close(); chrome.kill();
})().catch((e) => { console.error(e); process.exit(1); });
