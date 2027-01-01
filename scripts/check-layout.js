const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9333;
const URL = process.argv[2] || 'http://localhost:4174/';
const OUTDIR = process.argv[3] || path.join(os.tmpdir(), 'ph-shots');
const WIDTHS = [1440, 1024, 768, 375];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  fs.mkdirSync(OUTDIR, { recursive: true });
  const profile = path.join(os.tmpdir(), 'ph-chrome-' + Date.now());
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--disable-gpu', 'about:blank',
  ], { stdio: 'ignore' });

  let target;
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json`);
      const list = await r.json();
      target = list.find((t) => t.type === 'page');
      if (target) break;
    } catch (e) {}
    await sleep(250);
  }
  if (!target) throw new Error('Chrome did not start');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0;
  const pending = new Map();
  const waiters = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
    } else if (msg.method) {
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].method === msg.method) { waiters[i].res(msg.params); waiters.splice(i, 1); }
      }
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params }));
  });
  const once = (method, timeout = 20000) => new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('timeout ' + method)), timeout);
    waiters.push({ method, res: (p) => { clearTimeout(t); res(p); } });
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + JSON.stringify(r.exceptionDetails.exception || {}));
    return r.result.value;
  };
  const screenshot = async (file, clip) => {
    const params = { format: 'jpeg', quality: 82 };
    if (clip) { params.clip = { ...clip, scale: 1 }; params.captureBeyondViewport = true; }
    const r = await send('Page.captureScreenshot', params);
    fs.writeFileSync(path.join(OUTDIR, file), Buffer.from(r.data, 'base64'));
  };

  await send('Page.enable');
  await send('Runtime.enable');
  const report = {};

  for (const width of WIDTHS) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: width < 500 ? 760 : 900, deviceScaleFactor: 1, mobile: false });
    const loaded = once('Page.loadEventFired');
    await send('Page.navigate', { url: URL + (URL.endsWith('/') ? '' : '/') + '#/' });
    await loaded.catch(() => {});
    await sleep(1800);
    // Ensure feed is on home route
    await evaluate(`(async () => { if (!document.querySelector('.hero')) { location.hash = '#/'; await new Promise(r => setTimeout(r, 1200)); } return 1; })()`);
    await sleep(600);

    const info = await evaluate(`(() => {
      const q = (s) => document.querySelector(s);
      const qa = (s) => [...document.querySelectorAll(s)];
      const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY), left: Math.round(b.left), right: Math.round(b.right) }; };
      const overlap = (a, b) => { if (!a || !b) return false; return !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top); };
      const hg = q('.hero-grid');
      const cols = hg ? getComputedStyle(hg).gridTemplateColumns.split(' ').map(v => parseFloat(v)) : [];
      const art = q('.hero-art');
      const hcards = qa('.hcard');
      const front = q('.hcard.pos-0');
      const backs = qa('.hcard-back');
      const stickers = qa('.sticker-burst');
      const frontTexts = front ? qa('.hcard.pos-0 .hc-title, .hcard.pos-0 .hc-quote, .hcard.pos-0 .hc-meta, .hcard.pos-0 .hc-top') : [];
      const grid = q('#cards');
      const cards = qa('#cards .card');
      const firstRow = cards.slice(0, Math.max(1, cols3(grid)));
      function cols3(g) { if (!g) return 1; return getComputedStyle(g).gridTemplateColumns.split(' ').length; }
      const tops = cards.map(c => Math.round(c.getBoundingClientRect().top + scrollY));
      const heights = cards.map(c => Math.round(c.getBoundingClientRect().height));
      const aligned = firstRow.map(c => {
        const b = c.getBoundingClientRect();
        const sel = (s) => { const e = c.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.top - b.top); };
        return { top: sel('.card-top'), h3: sel('h3'), pitch: sel('.card-pitch'), quote: sel('.card-quote'), tags: sel('.card-tags'), foot: sel('.card-foot') };
      });
      const labelOverlaps = cards.map(c => {
        const b = c.querySelector('.badge-src'), h = c.querySelector('.heat');
        if (!b || !h) return false;
        return overlap(r(b), r(h));
      }).filter(Boolean).length;
      const labelClipped = cards.map(c => {
        const b = c.querySelector('.badge-src'), h = c.querySelector('.heat');
        const chk = (el) => el ? (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) : false;
        return chk(b) || chk(h);
      }).filter(Boolean).length;
      const cardOverflow = cards.map(c => c.scrollWidth > c.clientWidth + 1).filter(Boolean).length;
      const header = q('.site-header');
      const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
      const heroCardsBelowHeader = hcards.every(c => c.getBoundingClientRect().top >= headerBottom);
      const cardsInsideArt = qa('.hcard').every(c => { const cr = c.getBoundingClientRect(), ar = art.getBoundingClientRect(); return cr.left >= ar.left - 1 && cr.right <= ar.right + 1; });
      const stickersCoverText = stickers.some(s => frontTexts.some(t => overlap(r(s), r(t))));
      const stickerCount = stickers.length;
      const hcardCount = hcards.length;
      const backTextsHidden = backs.every(c => { const b = c.querySelector('.hc-body'); return !b || getComputedStyle(b).display === 'none'; });
      const doc = document.documentElement;
      return {
        innerWidth, scrollWidth: doc.scrollWidth, bodyScrollWidth: document.body.scrollWidth, hOverflow: doc.scrollWidth > innerWidth + 1,
        heroCols: cols.map(v => Math.round(v)), heroColsRatio: cols.length === 2 ? +(cols[0] / (cols[0] + cols[1])).toFixed(3) : null,
        heroGap: hg ? getComputedStyle(hg).columnGap : null,
        heroArt: r(art), hcardRects: hcards.map(c => ({ cls: c.className, ...r(c) })),
        front: r(front), frontVisible: front ? (r(front).w > 0 && r(front).h > 0) : false,
        backPeek: backs.map(c => r(c)),
        stickers: stickers.map(s => ({ t: s.textContent.trim(), ...r(s) })),
        stickerCount, hcardCount, stickersCoverText, heroCardsBelowHeader, cardsInsideArt, backTextsHidden,
        gridCols: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 0,
        gridGap: grid ? getComputedStyle(grid).columnGap : null,
        cardCount: cards.length,
        cardOverflow, labelOverlaps, labelClipped,
        firstRowAligned: aligned,
        firstRowHeights: firstRow.map(c => Math.round(c.getBoundingClientRect().height)),
        allCardHeights: heights,
        cardTopRows: qa('#cards .card-top').map(el => Math.round(el.getBoundingClientRect().top + scrollY)).slice(0, 6),
      };
    })()`);
    report['w' + width] = info;

    // Screenshots at each width (hero + feed)
    const heroRect = await evaluate(`(() => { const e = document.querySelector('.hero'); const b = e.getBoundingClientRect(); return { x: 0, y: Math.round(b.top + scrollY), width: innerWidth, height: Math.max(200, Math.round(b.height)) }; })()`);
    await screenshot(`hero-${width}.jpg`, heroRect);
    const feedRect = await evaluate(`(() => { const g = document.querySelector('#cards'); const cs = [...g.querySelectorAll('.card')]; const b = g.getBoundingClientRect(); const n = getComputedStyle(g).gridTemplateColumns.split(' ').length; const rowBottom = Math.max(...cs.slice(0, n).map(c => c.getBoundingClientRect().bottom)); const head = document.querySelector('#feed .section-head'); const hr = head ? head.getBoundingClientRect().top : b.top; return { x: 0, y: Math.round(hr + scrollY) - 10, width: innerWidth, height: Math.round(rowBottom - hr) + 20 }; })()`);
    await screenshot(`cards-${width}.jpg`, feedRect);
    if (width === 1440 || width === 375) {
      // capture 2 rows on desktop (all 20 cards? first 2 rows), full first rows
      const more = await evaluate(`(() => { const g = document.querySelector('#cards'); const cs = [...g.querySelectorAll('.card')]; const n = 2; const top = Math.round(cs[0].getBoundingClientRect().top + scrollY) - 8; const bottom = Math.round(Math.max(...cs.slice(0, 6).map(c => c.getBoundingClientRect().bottom))); return { x: 0, y: top, width: innerWidth, height: Math.min(1600, bottom - top + 16) }; })()`);
      await screenshot(`cards2-${width}.jpg`, more);
    }
  }

  // Match results at 1440 and 375
  for (const width of [1440, 375]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: width < 500 ? 760 : 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: URL + (URL.endsWith('/') ? '' : '/') + '#/match' });
    await sleep(1800);
    await evaluate(`(async () => {
      const click = (sel) => { const el = document.querySelector(sel); if (el) el.click(); return !!el; };
      click('[data-mgroup="persona"][data-mvalue="student"]');
      click('[data-mgroup="skills"][data-mvalue="code"]');
      await new Promise(r => setTimeout(r, 300));
      const s = document.querySelector('#match-submit'); if (s) s.click();
      await new Promise(r => setTimeout(r, 2600));
      return 1;
    })()`);
    await sleep(800);
    const minfo = await evaluate(`(() => {
      const qa = (s) => [...document.querySelectorAll(s)];
      const q = (s) => document.querySelector(s);
      const cards = qa('#match-grid .card');
      const overlap = (a, b) => { if (!a || !b) return false; return !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top); };
      const rect = (el) => el.getBoundingClientRect();
      const bad = cards.filter(c => {
        const b = c.querySelector('.badge-src'), h = c.querySelector('.heat');
        if (!b || !h) return false;
        return overlap(rect(b), rect(h));
      }).length;
      const matchBadges = qa('#match-grid .match-badge').length;
      const ownLineRight = cards.every(c => {
        const b = c.querySelector('.badge-src'), h = c.querySelector('.heat');
        if (!b || !h) return true;
        const br = rect(b), hr = rect(h);
        return br.right < hr.left && Math.abs(br.top - hr.top) < 20;
      });
      const pos = qa('#match-grid .badge-src, #match-grid .heat').map(e => getComputedStyle(e).position).filter(p => p === 'absolute').length;
      const grid = q('#match-grid');
      const all = qa('.card');
      const clipped = all.filter(c => c.scrollWidth > c.clientWidth + 1).length;
      return {
        innerWidth, scrollWidth: document.documentElement.scrollWidth, hOverflow: document.documentElement.scrollWidth > innerWidth + 1,
        matchCards: cards.length, badgeOverlaps: bad, matchBadges, sameRowLabels: ownLineRight, absoluteLabels: pos,
        gridCols: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 0,
        allCardOverflow: clipped,
        sample: cards.slice(0, 3).map(c => { const m = c.querySelector('.match-badge'), b = c.querySelector('.badge-src'), h = c.querySelector('.heat'); return { match: m ? m.textContent.trim() : null, cat: b ? b.textContent.trim() : null, heat: h ? h.textContent.trim() : null }; }),
      };
    })()`);
    report['match_w' + width] = minfo;
    const mrect = await evaluate(`(() => { const sec = document.querySelector('.match-results') || document.body; const b = sec.getBoundingClientRect(); return { x: 0, y: Math.round(b.top + scrollY), width: innerWidth, height: Math.min(1500, Math.round(b.height)) }; })()`);
    await screenshot(`match-${width}.jpg`, mrect);
    const gridRect = await evaluate(`(() => { const g = document.querySelector('#match-grid'); if (!g) return null; const cs = [...g.querySelectorAll('.card')]; const n = getComputedStyle(g).gridTemplateColumns.split(' ').length; const b = g.getBoundingClientRect(); const bottom = Math.max(...cs.slice(0, n).map(c => c.getBoundingClientRect().bottom)); return { x: 0, y: Math.round(b.top + scrollY) - 10, width: innerWidth, height: Math.round(bottom - b.top) + 20 }; })()`);
    if (gridRect) await screenshot(`match-grid-${width}.jpg`, gridRect);
  }

  fs.writeFileSync(path.join(OUTDIR, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  ws.close();
  chrome.kill();
}
main().catch((e) => { console.error('ERR', e); process.exit(1); });
