const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9343;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const profile = path.join(os.tmpdir(), 'ph-chrome-cd-' + Date.now());
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 60; i++) { try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); target = list.find((t) => t.type === 'page'); if (target) break; } catch (e) {} await sleep(250); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const pending = new Map(); const events = [];
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); } else if (m.method === 'Runtime.exceptionThrown' || m.method === 'Runtime.consoleAPICalled') { events.push(m); } };
  const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'http://localhost:4174/' });
  await sleep(2400);
  console.log('env', await evaluate(`JSON.stringify({ reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, hidden: document.hidden, vis: document.visibilityState, hc: !!document.querySelector('.hcard-1'), art: !!document.querySelector('.hero-art'), timer: typeof window.requestAnimationFrame })`));
  console.log('intervals/fns', await evaluate(`(() => { const c = document.querySelector('.hcard-1'); return JSON.stringify({ cls: c.className, anim: getComputedStyle(c).animationName, animDur: getComputedStyle(c).animationDuration }); })()`));
  await sleep(4200);
  console.log('after 6.6s', await evaluate(`(() => { const c = document.querySelector('.hcard-1'); return JSON.stringify({ title: c.querySelector('.hc-title').textContent.slice(0,30), href: c.getAttribute('href'), cls: c.className, anim: getComputedStyle(c).animationName }); })()`));
  console.log('events', JSON.stringify(events.slice(0, 5)));
  ws.close(); chrome.kill();
})().catch((e) => { console.error(e); process.exit(1); });
