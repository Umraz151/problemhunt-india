const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9335;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const profile = path.join(os.tmpdir(), 'ph-chrome-q-' + Date.now());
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
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const loaded = once('Page.loadEventFired');
  await send('Page.navigate', { url: 'http://localhost:4174/' });
  await loaded.catch(() => {});
  await sleep(2200);
  const quote = await evaluate(`(() => {
    const q = document.querySelector('#cards .card .card-quote');
    const s = q.querySelector('.q-clamp');
    const cs = getComputedStyle(s);
    const qcs = getComputedStyle(q);
    return { blockDisplay: qcs.display, spanDisplay: cs.display, spanClientH: s.clientHeight, spanScrollH: s.scrollHeight, spanLineH: cs.lineHeight, padBottom: qcs.paddingBottom, ok: s.clientHeight <= Math.round(3 * parseFloat(cs.lineHeight)) + 1 };
  })()`);
  // match results
  await evaluate(`(async () => {
    location.hash = '#/match'; await new Promise(r => setTimeout(r, 1400));
    const click = (sel) => { const el = document.querySelector(sel); if (el) el.click(); return !!el; };
    click('[data-mgroup="persona"][data-mvalue="student"]');
    click('[data-mgroup="skills"][data-mvalue="code"]');
    await new Promise(r => setTimeout(r, 350));
    const s = document.querySelector('#match-submit'); if (s) s.click();
    await new Promise(r => setTimeout(r, 2800));
    return 1;
  })()`);
  await sleep(500);
  const match = await evaluate(`(() => {
    const g = document.querySelector('#match-grid');
    const cards = [...g.querySelectorAll('.card')];
    const abs = (v) => Math.round(v);
    const rows = cards.map(c => {
      const b = c.getBoundingClientRect();
      const sel = (s) => { const e = c.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.top - b.top); };
      return { top: abs(b.top + scrollY), left: abs(b.left), w: abs(b.width), h: abs(b.height), match: sel('.card-matchline'), catTop: sel('.card-top'), h3: sel('h3'), pitch: sel('.card-pitch'), quote: sel('.card-quote'), tags: sel('.card-tags'), foot: sel('.card-foot') };
    });
    const matchBadgePos = [...g.querySelectorAll('.match-badge')].map(e => getComputedStyle(e).position);
    const catPos = [...g.querySelectorAll('.badge-src')].map(e => getComputedStyle(e).position);
    const heatPos = [...g.querySelectorAll('.heat')].map(e => getComputedStyle(e).position);
    return { cards: rows, matchBadgePos, catPos: [...new Set(catPos)], heatPos: [...new Set(heatPos)] };
  })()`);
  console.log(JSON.stringify({ quote, match }, null, 2));
  ws.close(); chrome.kill();
})().catch((e) => { console.error(e); process.exit(1); });
