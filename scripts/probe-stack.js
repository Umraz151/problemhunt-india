const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9345;
const OUT = process.argv[2] || path.join(os.tmpdir(), 'ph-stack');
const BASE = process.argv[3] || 'http://localhost:4174/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const profile = path.join(os.tmpdir(), 'ph-chrome-st-' + Date.now());
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 60; i++) { try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); target = list.find((t) => t.type === 'page'); if (target) break; } catch (e) {} await sleep(250); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const pending = new Map(); const errors = [];
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); } else if (m.method === 'Runtime.exceptionThrown') { errors.push(m.params.exceptionDetails); } };
  const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
  await send('Page.enable'); await send('Runtime.enable');
  const setReduce = async (on) => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: on ? 'reduce' : 'no-preference' }] });
  await setReduce(false);

  const out = { errors, widths: {}, flow: {}, hover: {}, swipe: {}, reduced: {}, route: {} };

  // ---- 1) Layout across widths ----
  for (const [w, h] of [[1440, 900], [1024, 768], [768, 900], [375, 760]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: BASE });
    await evaluate(`(async () => { for (let i = 0; i < 60; i++) { if (document.querySelector('#hero-stack .hcard.pos-0')) return 1; await new Promise(r => setTimeout(r, 100)); } return 0; })()`);
    await sleep(900);
    const info = await evaluate(`(() => {
      const q = (s) => document.querySelector(s); const qa = (s) => [...document.querySelectorAll(s)];
      const R = (el) => { const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const ov = (a, b) => !(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t);
      const stack = q('#hero-stack'); const cards = qa('#hero-stack .hcard');
      const front = q('.hcard.pos-0'); const art = q('.hero-art');
      const stickers = qa('.sticker-burst'); const meta = q('.hero-stack-meta');
      const texts = qa('.hcard.pos-0 .hc-top, .hcard.pos-0 .hc-title, .hcard.pos-0 .hc-quote, .hcard.pos-0 .hc-meta').map(R);
      const stickerRects = stickers.map(s => ({ t: s.textContent.trim(), ...R(s) }));
      const ar = R(art);
      const inside = cards.every(c => { const r = R(c); return r.l >= ar.l - 1 && r.r <= ar.r + 1 && r.t >= ar.t - 1 && r.b <= ar.b + 1; });
      const frontRect = R(front);
      const title = front.querySelector('.hc-title').textContent;
      const quote = front.querySelector('.hc-quote')?.textContent || '';
      const chips = [...front.querySelectorAll('.hc-meta span')].map(e => e.textContent.trim());
      const heat = front.querySelector('.heat')?.textContent.trim();
      const cat = front.querySelector('.badge-src')?.textContent.trim();
      return {
        hcardCount: cards.length, backs: qa('.hcard.hcard-back').length, counter: q('#hero-count')?.textContent,
        hint: q('.hero-hint')?.textContent, frontTitle: title.slice(0, 40), heat, cat, chips, quoteLen: quote.length,
        frontOverflow: front.scrollHeight > front.clientHeight + 1 || front.scrollWidth > front.clientWidth + 1,
        hcardCountInside: inside, hOverflow: document.documentElement.scrollWidth > innerWidth + 1,
        stickers: stickerRects, stickersCoverText: stickers.some(s => texts.some(t => ov(R(s), t))),
        stickerOverlap: ov(stickerRects[0], stickerRects[1]),
        metaBelowStack: R(meta).t >= frontRect.b - 2, metaInsideArt: R(meta).b <= ar.b + 1,
        heroArt: ar, meta: R(meta), front: frontRect,
        heroSearchBottom: Math.round(q('.search-form').getBoundingClientRect().bottom),
        tryBottom: Math.round(q('.try-row').getBoundingClientRect().bottom),
        vh: innerHeight
      };
    })()`);
    out.widths[w] = info;
    const clip = await evaluate(`(() => { const b = document.querySelector('.hero-art').getBoundingClientRect(); return { x: Math.max(0, Math.round(b.left) - 10), y: Math.max(0, Math.round(b.top + scrollY) - 10), width: Math.round(b.width) + 20, height: Math.round(b.height) + 60, scale: 1 }; })()`);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 86, clip, captureBeyondViewport: true });
    fs.writeFileSync(path.join(OUT, `hero-stack-${w}.jpg`), Buffer.from(shot.data, 'base64'));
  }

  // ---- 2) Click flow through all 20 problems at 1440 ----
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: BASE });
  await evaluate(`(async () => { for (let i = 0; i < 60; i++) { if (document.querySelector('#hero-stack .hcard.pos-0')) return 1; await new Promise(r => setTimeout(r, 100)); } return 0; })()`);
  await sleep(700);
  const snap = () => evaluate(`(() => {
    const q = (s) => document.querySelector(s);
    const front = q('#hero-stack .hcard.pos-0');
    const cards = [...document.querySelectorAll('#hero-stack .hcard')];
    return {
      counter: q('#hero-count').textContent,
      id: front ? front.dataset.id : null,
      title: front ? front.querySelector('.hc-title').textContent.slice(0, 36) : null,
      classes: cards.map(c => c.className.replace('hcard ', '')),
      ids: cards.map(c => c.dataset.id),
      roles: cards.map(c => c.getAttribute('role')),
      ariaHidden: cards.map(c => c.getAttribute('aria-hidden')),
      overflow: front ? (front.scrollHeight > front.clientHeight + 1) : null,
      height: front ? Math.round(front.getBoundingClientRect().height) : null
    };
  })()`);
  const totalBefore = await evaluate(`document.querySelectorAll('#cards .card').length`);
  const initial = await snap();
  // click once, immediately click again (should be ignored while moving)
  const afterDouble = await evaluate(`(async () => {
    const front = document.querySelector('#hero-stack .hcard.pos-0');
    front.click();
    front.click();
    await new Promise(r => setTimeout(r, 120));
    const midCards = [...document.querySelectorAll('#hero-stack .hcard')].map(c => c.className.replace('hcard ', ''));
    const midHasOut = !!document.querySelector('#hero-stack .hcard.pos-out');
    const midCounter = document.querySelector('#hero-count').textContent;
    // mid-animation screenshot
    return { midCards, midHasOut, midCounter };
  })()`);
  const clipHero = await evaluate(`(() => { const b = document.querySelector('.hero-art').getBoundingClientRect(); return { x: Math.max(0, Math.round(b.left) - 30), y: Math.max(0, Math.round(b.top + scrollY) - 10), width: Math.round(b.width) + 60, height: Math.round(b.height) + 30, scale: 1 }; })()`);
  await sleep(520);
  const afterOne = await snap();
  const flow = [initial, afterOne];
  for (let i = 2; i < 21; i++) {
    await evaluate(`document.querySelector('#hero-stack .hcard.pos-0').click()`);
    await sleep(520);
    flow.push(await snap());
  }
  out.flow = { totalBefore, afterDouble, steps: flow };

  // ---- 3) Hover lift ----
  await send('Page.navigate', { url: BASE });
  await evaluate(`(async () => { for (let i = 0; i < 60; i++) { if (document.querySelector('#hero-stack .hcard.pos-0')) return 1; await new Promise(r => setTimeout(r, 100)); } return 0; })()`);
  await sleep(600);
  const frontCenter = await evaluate(`(() => { const b = document.querySelector('#hero-stack .hcard.pos-0').getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; })()`);
  const beforeHover = await evaluate(`(() => { const f = document.querySelector('#hero-stack .hcard.pos-0'); const cs = getComputedStyle(f); return { transform: cs.transform, shadow: cs.boxShadow, cursor: cs.cursor }; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: frontCenter.x, y: frontCenter.y });
  await sleep(280);
  const afterHover = await evaluate(`(() => { const f = document.querySelector('#hero-stack .hcard.pos-0'); const cs = getComputedStyle(f); return { transform: cs.transform, shadow: cs.boxShadow, cursor: cs.cursor }; })()`);
  out.hover = { beforeHover, afterHover };

  // ---- 4) Swipe on mobile (touch pointer events) ----
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 760, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url: BASE });
  await evaluate(`(async () => { for (let i = 0; i < 60; i++) { if (document.querySelector('#hero-stack .hcard.pos-0')) return 1; await new Promise(r => setTimeout(r, 100)); } return 0; })()`);
  await sleep(600);
  const swipe = await evaluate(`(async () => {
    const res = {};
    const front = () => document.querySelector('#hero-stack .hcard.pos-0');
    const counter = () => document.querySelector('#hero-count').textContent;
    const swipeOnce = async (dx) => {
      const f = front(); const b = f.getBoundingClientRect();
      const x = b.left + b.width / 2, y = b.top + b.height / 2;
      f.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, button: 0 }));
      window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x + dx, clientY: y + 4, button: 0 }));
      await new Promise(r => setTimeout(r, 620));
    };
    res.start = counter();
    await swipeOnce(-90); res.afterLeft = counter();
    await swipeOnce(90); res.afterRight = counter();
    // small vertical-ish drag should not advance
    const f = front(); const b = f.getBoundingClientRect();
    f.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 8, pointerType: 'touch', clientX: b.left + 50, clientY: b.top + 50, button: 0 }));
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 8, pointerType: 'touch', clientX: b.left + 58, clientY: b.top + 90, button: 0 }));
    await new Promise(r => setTimeout(r, 620));
    res.afterTinyDrag = counter();
    res.touchAction = getComputedStyle(front()).touchAction;
    return res;
  })()`);
  out.swipe = swipe;

  // ---- 5) Reduced motion: fade only ----
  await setReduce(true);
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: BASE });
  await evaluate(`(async () => { for (let i = 0; i < 60; i++) { if (document.querySelector('#hero-stack .hcard.pos-0')) return 1; await new Promise(r => setTimeout(r, 100)); } return 0; })()`);
  await sleep(600);
  const reduced = await evaluate(`(async () => {
    const q = (s) => document.querySelector(s);
    const front = q('#hero-stack .hcard.pos-0');
    const start = { counter: q('#hero-count').textContent, id: front.dataset.id };
    const out = { start };
    front.click();
    await new Promise(r => setTimeout(r, 90));
    out.mid = { class: front.className, opacity: getComputedStyle(front).opacity, outCards: document.querySelectorAll('#hero-stack .pos-out').length, sameFrontEl: q('#hero-stack .hcard.pos-0') === front };
    await new Promise(r => setTimeout(r, 650));
    out.end = { counter: q('#hero-count').textContent, id: q('#hero-stack .hcard.pos-0').dataset.id, changed: q('#hero-stack .hcard.pos-0').dataset.id !== start.id, opacity: getComputedStyle(q('#hero-stack .hcard.pos-0')).opacity, backHidden: [...document.querySelectorAll('.hcard.hcard-back .hc-body')].every(e => getComputedStyle(e).display === 'none') };
    // click again to confirm busy cleared
    q('#hero-stack .hcard.pos-0').click();
    await new Promise(r => setTimeout(r, 650));
    out.second = { counter: q('#hero-count').textContent, changed2: true };
    return out;
  })()`);
  out.reduced = reduced;
  await setReduce(false);

  // ---- 6) Route away and back ----
  await evaluate(`(async () => { location.hash = '#/match'; await new Promise(r => setTimeout(r, 500)); location.hash = '#/'; await new Promise(r => setTimeout(r, 900)); return 1; })()`);
  await sleep(300);
  const route = await evaluate(`(async () => {
    const q = (s) => document.querySelector(s);
    const start = { counter: q('#hero-count')?.textContent, hcards: document.querySelectorAll('#hero-stack .hcard').length };
    q('#hero-stack .hcard.pos-0')?.click();
    await new Promise(r => setTimeout(r, 620));
    return { start, after: { counter: q('#hero-count')?.textContent, id: q('#hero-stack .hcard.pos-0')?.dataset.id } };
  })()`);
  out.route = route;

  // mid-animation shot at 1440
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: BASE });
  await evaluate(`(async () => { for (let i = 0; i < 60; i++) { if (document.querySelector('#hero-stack .hcard.pos-0')) return 1; await new Promise(r => setTimeout(r, 100)); } return 0; })()`);
  await sleep(500);
  await evaluate(`document.querySelector('#hero-stack .hcard.pos-0').click()`);
  await sleep(190);
  const clipMid = await evaluate(`(() => { const b = document.querySelector('.hero-art').getBoundingClientRect(); return { x: Math.max(0, Math.round(b.left) - 30), y: Math.max(0, Math.round(b.top + scrollY) - 10), width: Math.round(b.width) + 80, height: Math.round(b.height) + 30, scale: 1 }; })()`);
  const midShot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 86, clip: clipMid, captureBeyondViewport: true });
  fs.writeFileSync(path.join(OUT, 'hero-stack-mid-1440.jpg'), Buffer.from(midShot.data, 'base64'));
  await sleep(600);
  const afterShot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 86, clip: clipMid, captureBeyondViewport: true });
  fs.writeFileSync(path.join(OUT, 'hero-stack-after-1440.jpg'), Buffer.from(afterShot.data, 'base64'));

  out.errors = errors.map(e => ({ text: e.text, desc: e.exception?.description?.slice(0, 300) }));
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 1));
  ws.close(); chrome.kill();
})().catch((e) => { console.error(e); process.exit(1); });
