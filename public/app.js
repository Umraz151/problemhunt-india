/* ============================================================
   ProblemHunt — app.js
   Hash-routed SPA: feed (#/), problem detail (#/p/<id>),
   match quiz (#/match), saved ideas (#/saved).
   Main-action hooks: window.mindcase.start() / .finish()
   ============================================================ */
(() => {
  'use strict';

  // ---------- tiny helpers ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  const fmt = (n) => Number(n).toLocaleString('en-IN');
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const STORE_KEY = 'problemhunt:saved:v1';

  // ---------- Mindcase badge hooks (queued until badge.js is ready) ----------
  const mcQueue = [];
  let mcFlushTimer = null;
  let mcStartedAt = 0;
  const mcLive = () => !!(window.mindcase && window.mindcase.badge && typeof window.mindcase.start === 'function');
  function flushMcQueue() {
    if (!mcQueue.length || !mcLive()) return;
    const q = mcQueue.splice(0);
    q.forEach((name) => { try { window.mindcase[name]?.(); } catch {} });
  }
  function ensureMcFlush() {
    if (mcFlushTimer) return;
    let tries = 0;
    mcFlushTimer = setInterval(() => {
      flushMcQueue();
      if (!mcQueue.length || ++tries > 160) { clearInterval(mcFlushTimer); mcFlushTimer = null; }
    }, 250);
  }
  function mcCall(name) {
    if (mcLive()) { try { window.mindcase[name]?.(); } catch {} return true; }
    mcQueue.push(name);
    ensureMcFlush();
    return false;
  }
  const mcStart = () => { mcStartedAt = Date.now(); mcCall('start'); };
  const mcFinish = () => { mcCall('finish'); };
  window.addEventListener('mindcase:ready', flushMcQueue);

  const SOURCE_META = {
    online: { label: 'Online & Software', short: 'Online', emoji: '📱' },
    offline: { label: 'Offline & Local', short: 'Offline', emoji: '🏪' },
    work: { label: 'Work & Freelance', short: 'Work', emoji: '💼' },
    world: { label: 'World & Industry', short: 'World', emoji: '🌍' },
  };
  const PERSONA_META = {
    student: { label: 'Students', emoji: '🎓' },
    freelancer: { label: 'Freelancers', emoji: '💻' },
    founder: { label: 'Founders', emoji: '🚀' },
    jobseeker: { label: 'Job seekers', emoji: '🔍' },
    professional: { label: 'Working pros', emoji: '💼' },
    smallbiz: { label: 'Local businesses', emoji: '🏪' },
    anyone: { label: 'Anyone', emoji: '🙌' },
  };
  const SKILL_META = {
    code: { label: 'Code', emoji: '⌨️', why: 'You can code it' },
    content: { label: 'Design & Content', emoji: '🎨', why: 'You can design & tell the story' },
    growth: { label: 'Sales & Growth', emoji: '📈', why: 'You can sell & grow it' },
    ai: { label: 'AI & Data', emoji: '🤖', why: 'You can automate it with AI' },
    ops: { label: 'Ops & No-code', emoji: '🛠️', why: 'You can run it no-code' },
    ideas: { label: 'Ideas only', emoji: '💡', why: 'You bring the hustle' },
  };
  const EFFORT_META = {
    easy: { label: 'A weekend', emoji: '⚡' },
    medium: { label: '2–4 weeks', emoji: '🗓️' },
    big: { label: 'A big swing', emoji: '🚀' },
  };
  const DIFF_RANK = { Easy: 1, Medium: 2, Hard: 3 };
  const DIFF_META = {
    Easy: { label: 'Simple', emoji: '🌱' },
    Medium: { label: 'Medium', emoji: '⚡' },
    Hard: { label: 'Advanced', emoji: '🚀' },
  };
  const diffLabel = (d) => DIFF_META[d]?.label || d || 'Medium';
  const HEAT_WEIGHT = { hot: 3, rising: 2, steady: 1 };
  const HEAT_META = {
    hot: { label: 'Hot right now', cls: 'hot', icon: '<span class="flame">🔥</span>' },
    rising: { label: 'Rising fast', cls: 'rising', icon: '📈' },
    steady: { label: 'Evergreen', cls: 'steady', icon: '✅' },
  };

  // ---------- state ----------
  let DATA = { meta: {}, problems: [] };
  let BY_ID = new Map();
  const state = {
    filters: { src: 'all', cat: 'all', diff: 'all', for: 'all', hot: false, q: '' },
    sort: 'trending',
    saved: new Set(),
    match: { persona: null, skills: [], effort: 'any' },
    matchResult: null,
    searchTrack: { started: false, finishTimer: null },
  };
  let revealObserver = null;
  let countObserver = null;

  // ---------- saved (localStorage) ----------
  function loadSaved() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      state.saved = new Set(Array.isArray(raw) ? raw.filter((id) => BY_ID.has(id)) : []);
    } catch { state.saved = new Set(); }
  }
  function persistSaved() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify([...state.saved])); } catch {}
    syncSavedUI();
  }
  function syncSavedUI() {
    const n = state.saved.size;
    const badge = $('#nav-saved-count');
    if (badge) { badge.textContent = String(n); badge.classList.toggle('zero', n === 0); }
    $$('[data-save]').forEach((btn) => {
      const id = btn.getAttribute('data-save');
      const on = state.saved.has(id);
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      const label = btn.querySelector('.save-label');
      if (label) label.textContent = on ? 'Saved' : 'Save';
    });
  }
  function toggleSave(id, btn) {
    if (!BY_ID.has(id)) return;
    const was = state.saved.has(id);
    if (was) state.saved.delete(id); else state.saved.add(id);
    persistSaved();
    if (btn) { btn.classList.remove('just'); void btn.offsetWidth; btn.classList.add('just'); }
    showToast(was ? 'Removed from My Ideas' : 'Saved to My Ideas ✓');
    if (currentRoute().name === 'saved') renderSaved();
  }

  // ---------- toast ----------
  let toastTimer = null;
  function showToast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2300);
  }

  // ---------- search haystack ----------
  const haystacks = new Map();
  function buildHaystack(p) {
    const parts = [
      p.title, p.hook, p.pitch, p.category, p.scope, p.sourceType, SOURCE_META[p.sourceType]?.label,
      p.searchTerms, (p.tags || []).join(' '), (p.professions || []).join(' '), (p.interests || []).join(' '),
      (p.personas || []).map((k) => PERSONA_META[k]?.label || k).join(' '),
      (p.skills || []).map((k) => SKILL_META[k]?.label || k).join(' '),
      p.whoSuffers, p.whyNow, p.build?.what, (p.build?.features || []).join(' '),
      (p.evidence || []).map((e) => `${e.source} ${e.quote} ${e.type}`).join(' '),
      (p.stats || []).map((s) => `${s.value} ${s.label}`).join(' '),
    ];
    return norm(parts.join(' '));
  }
  function searchTokens(q) {
    return norm(q).split(/\s+/).map((t) => t.trim()).filter(Boolean);
  }
  function matchesQuery(p, tokens) {
    if (!tokens.length) return true;
    const h = haystacks.get(p.id) || '';
    return tokens.every((t) => h.includes(t));
  }

  // ---------- filtering / sorting ----------
  function counts() {
    const c = { src: {}, cat: {}, diff: {}, for: {} };
    for (const p of DATA.problems) {
      c.src[p.sourceType] = (c.src[p.sourceType] || 0) + 1;
      c.cat[p.category] = (c.cat[p.category] || 0) + 1;
      c.diff[p.difficulty || 'Medium'] = (c.diff[p.difficulty || 'Medium'] || 0) + 1;
      for (const k of p.personas || []) c.for[k] = (c.for[k] || 0) + 1;
    }
    return c;
  }
  function getFiltered() {
    const f = state.filters;
    const tokens = searchTokens(f.q);
    const list = DATA.problems.filter((p) => {
      if (f.src !== 'all' && p.sourceType !== f.src) return false;
      if (f.cat !== 'all' && p.category !== f.cat) return false;
      if (f.diff && f.diff !== 'all' && (p.difficulty || 'Medium') !== f.diff) return false;
      if (f.for !== 'all' && !(p.personas || []).includes(f.for)) return false;
      if (f.hot && p.heat !== 'hot') return false;
      if (!matchesQuery(p, tokens)) return false;
      return true;
    });
    list.sort((a, b) => {
      if (state.sort === 'trending') {
        const s = (b.heat === 'hot') - (a.heat === 'hot');
        if (s) return s;
        const r = (b.evidenceCount || 0) - (a.evidenceCount || 0);
        if (r) return r;
        return (HEAT_WEIGHT[b.heat] || 0) - (HEAT_WEIGHT[a.heat] || 0);
      }
      if (state.sort === 'evidence') return (b.evidenceCount || 0) - (a.evidenceCount || 0);
      if (state.sort === 'easy') return (DIFF_RANK[a.difficulty] || 9) - (DIFF_RANK[b.difficulty] || 9) || (b.evidenceCount || 0) - (a.evidenceCount || 0);
      if (state.sort === 'az') return a.title.localeCompare(b.title);
      return 0;
    });
    return list;
  }
  function hasActiveFilters() {
    const f = state.filters;
    return f.src !== 'all' || f.cat !== 'all' || (f.diff && f.diff !== 'all') || f.for !== 'all' || f.hot || f.q.trim() !== '';
  }
  function resetFilters() {
    state.filters = { src: 'all', cat: 'all', diff: 'all', for: 'all', hot: false, q: '' };
    state.sort = 'trending';
  }

  // ---------- HTML builders ----------
  function sourceBadge(type) {
    const m = SOURCE_META[type] || SOURCE_META.online;
    return `<span class="badge-src ${esc(type)}">${m.emoji} ${esc(m.label)}</span>`;
  }
  function heatTag(heat) {
    const m = HEAT_META[heat] || HEAT_META.steady;
    return `<span class="heat ${m.cls}">${m.icon} ${esc(m.label)}</span>`;
  }
  function tagsHTML(p) {
    const diff = String(p.difficulty || 'Medium');
    const money = (p.build?.monetization && p.build.monetization[0]) || '';
    const moneyShort = money.split(/[—–:]/)[0].trim().split(/\s+/).slice(0, 2).join(' ');
    return [
      `<span class="tag diff-${diff.toLowerCase()}">${esc(diffLabel(diff))} build</span>`,
      p.buildTime ? `<span class="tag">⏱ ${esc(p.buildTime)}</span>` : '',
      moneyShort ? `<span class="tag money">💰 ${esc(moneyShort)}</span>` : '',
    ].join('');
  }
  function quoteText(p) {
    return p.quote || (p.evidence && p.evidence[0] && { text: p.evidence[0].quote, source: p.evidence[0].source, meta: p.evidence[0].meta }) || null;
  }
  function cardHTML(p, i = 0, opts = {}) {
    const q = quoteText(p);
    const savedOn = state.saved.has(p.id);
    return `
      <article class="card${opts.soft ? ' card-soft' : ''}" style="--i:${i}" data-id="${esc(p.id)}" role="link" tabindex="0" aria-label="${esc(p.title)} — open problem">
        <div class="card-top">
          ${sourceBadge(p.sourceType)}
          <span class="card-top-right">${heatTag(p.heat)}</span>
        </div>
        <h3><a href="#/p/${esc(p.id)}">${esc(p.title)}</a></h3>
        <p class="card-pitch">${esc(p.pitch)}</p>
        ${q ? `<blockquote class="card-quote"><span class="q-clamp">“${esc(q.text)}”<cite>— ${esc(q.source)}${q.meta ? ' · ' + esc(q.meta) : ''}</cite></span></blockquote>` : ''}
        <div class="card-tags">${tagsHTML(p)}</div>
        <div class="card-foot">
          <span class="card-ev">📊 <b>${esc(p.statLine || `${fmt(p.evidenceCount || 0)} evidence points`)}</b></span>
          <button class="save-btn${savedOn ? ' on' : ''}" type="button" data-save="${esc(p.id)}" aria-pressed="${savedOn}" aria-label="Save ${esc(p.title)} to My Ideas">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5h12a1 1 0 0 1 1 1V21l-7-4.6L5 21V4.5a1 1 0 0 1 1-1Z"/></svg>
            <span class="save-label">${savedOn ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </article>`;
  }
  function gridHTML(list, opts = {}) {
    return list.map((p, i) => cardHTML(p, i, { ...opts, soft: opts.softFirst && i === 0 })).join('');
  }

  // ---------- motion helpers ----------
  function initReveal(root = document) {
    if (revealObserver) revealObserver.disconnect();
    const els = $$('.reveal', root);
    if (prefersReduced || !('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('in')); return; }
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); revealObserver.unobserve(en.target); } });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    els.forEach((el) => revealObserver.observe(el));
  }
  function animateCounters(root = document) {
    const els = $$('[data-count]', root);
    if (countObserver) countObserver.disconnect();
    const run = (el) => {
      const target = Number(el.getAttribute('data-count') || 0);
      const suffix = el.getAttribute('data-suffix') || '';
      if (prefersReduced) { el.textContent = fmt(target) + suffix; return; }
      const dur = 1300;
      const t0 = performance.now();
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        const eased = 1 - Math.pow(1 - k, 3);
        el.textContent = fmt(Math.round(target * eased)) + suffix;
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    if (!('IntersectionObserver' in window)) { els.forEach(run); return; }
    countObserver = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { run(en.target); countObserver.unobserve(en.target); } });
    }, { threshold: 0.4 });
    els.forEach((el) => countObserver.observe(el));
  }
  function paintGrid(grid, html) {
    if (!grid) return;
    if (prefersReduced) { grid.innerHTML = html; return; }
    grid.classList.add('swap');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      grid.innerHTML = html;
      grid.classList.remove('swap');
    }));
  }

  // ---------- routing ----------
  function parseHash() {
    let h = location.hash || '#/';
    if (h.startsWith('#')) h = h.slice(1);
    if (!h.startsWith('/')) h = '/' + h;
    const [path, qs] = h.split('?');
    const params = new URLSearchParams(qs || '');
    const seg = path.split('/').filter(Boolean);
    if (seg.length === 0) return { name: 'feed', params };
    if (seg[0] === 'p' && seg[1]) return { name: 'detail', id: decodeURIComponent(seg[1]), params };
    if (seg[0] === 'match') return { name: 'match', params };
    if (seg[0] === 'saved') return { name: 'saved', params };
    return { name: 'notfound', params };
  }
  function currentRoute() { return parseHash(); }
  function setNav(name) {
    const map = { feed: 'feed', detail: 'feed', match: 'match', saved: 'saved' };
    $$('.nav-link').forEach((a) => a.classList.toggle('active', a.getAttribute('data-nav') === map[name]));
  }
  function setMeta(title, desc) {
    document.title = title;
    const m = document.querySelector('meta[name="description"]');
    if (m && desc) m.setAttribute('content', desc);
  }
  function go(hash) {
    if (location.hash === hash) route(); else location.hash = hash;
  }

  // ============================================================
  //  VIEW: FEED
  // ============================================================
  let feedRefs = null;
  let heroStack = null;
  function stopHeroStack() {
    if (!heroStack) return;
    clearTimeout(heroStack.timer);
    if (heroStack.ac) heroStack.ac.abort();
    heroStack = null;
  }
  function heroCardBodyHTML(p) {
    const q = quoteText(p);
    const money = ((p.build?.monetization && p.build.monetization[0]) || '').split(/[—–:]/)[0].trim().split(/\s+/).slice(0, 2).join(' ');
    return `
        <div class="hc-body">
          <div class="hc-top"><span class="badge-src ${esc(p.sourceType)}">${SOURCE_META[p.sourceType]?.emoji || '📌'} ${esc(SOURCE_META[p.sourceType]?.short || 'Problem')}</span><span class="heat ${HEAT_META[p.heat]?.cls || 'steady'}">${HEAT_META[p.heat]?.icon || '✅'} ${p.heat === 'hot' ? 'HOT' : p.heat === 'rising' ? 'RISING' : 'EVERGREEN'}</span></div>
          <p class="hc-title">${esc(p.title)}</p>
          ${q ? `<p class="hc-quote">“${esc(q.text.length > 110 ? q.text.slice(0, 108).trim() + '…' : q.text)}”</p>` : ''}
          <div class="hc-meta"><span>${esc(diffLabel(p.difficulty || 'Medium'))} build</span><span>${esc(p.buildTime || '2–3 weeks')}</span>${money ? `<span style="background:var(--ink);color:#fff">💰 ${esc(money)}</span>` : ''}</div>
        </div>`;
  }
  // Interactive hero flash-card stack: click/tap or swipe to send the front card
  // to the back and bring the next one forward, cycling through all problems.
  function initHeroStack(view, problems) {
    stopHeroStack();
    const stack = $('#hero-stack', view);
    const countEl = $('#hero-count', view);
    if (!stack || !problems || problems.length < 2) return;
    const cards = $$('.hcard', stack);
    if (cards.length !== 3) return;
    const n = problems.length;
    const ac = new AbortController();
    const opts = { signal: ac.signal };
    let current = 0;
    let busy = false;
    let lastSwipe = 0;
    let down = null;
    const reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const paint = (el, p) => { el.innerHTML = heroCardBodyHTML(p); el.dataset.id = p.id; };
    const updateCount = () => { if (countEl) countEl.textContent = `${current + 1} / ${n}`; };
    const setFrontA11y = (el, p, on) => {
      if (on) {
        el.removeAttribute('aria-hidden');
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        el.setAttribute('aria-label', `${p.title} — tap for next problem`);
      } else {
        el.setAttribute('aria-hidden', 'true');
        el.removeAttribute('role');
        el.removeAttribute('tabindex');
        el.removeAttribute('aria-label');
      }
    };
    heroStack = { ac, timer: null };
    const advance = () => {
      if (busy || !heroStack) return;
      const front = cards[0], b1 = cards[1], b2 = cards[2];
      busy = true;
      if (reduce()) {
        // Reduced motion: just fade between cards (no slide/flip)
        const swap = () => {
          if (!heroStack) return;
          current = (current + 1) % n;
          paint(front, problems[current]);
          setFrontA11y(front, problems[current], true);
          paint(b1, problems[(current + 1) % n]);
          paint(b2, problems[(current + 2) % n]);
          updateCount();
          if (front.animate) {
            const a = front.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
            a.finished.then(() => { if (heroStack) busy = false; }).catch(() => {});
          } else {
            front.style.opacity = '';
            busy = false;
          }
        };
        if (front.animate) {
          const a = front.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-in' });
          a.finished.then(swap).catch(() => {});
        } else {
          swap();
        }
        return;
      }
      const hadFocus = document.activeElement === front;
      // 1) Front card slides out to the right, rotates a little and fades
      front.className = 'hcard pos-out';
      setFrontA11y(front, null, false);
      // 2) Next card moves forward with a soft bounce, third card shifts up a spot
      b1.className = 'hcard pos-0';
      setFrontA11y(b1, problems[(current + 1) % n], true);
      b2.className = 'hcard hcard-back pos-1';
      if (hadFocus) b1.focus({ preventScroll: true });
      heroStack.timer = setTimeout(() => {
        if (!heroStack) return;
        current = (current + 1) % n;
        // 3) Outgoing card recycles to the back of the stack with the next problem
        front.className = 'hcard hcard-back pos-2 snap';
        paint(front, problems[(current + 2) % n]);
        void front.offsetWidth;
        front.classList.remove('snap');
        cards.push(cards.shift()); // [new front, next card, back card]
        updateCount();
        heroStack.timer = setTimeout(() => { if (heroStack) busy = false; }, 60);
      }, 400);
    };
    stack.addEventListener('click', (e) => {
      if (Date.now() - lastSwipe < 450) return;
      if (e.target.closest('.hcard.pos-0')) advance();
    }, opts);
    stack.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (!e.target.closest('.hcard.pos-0')) return;
      e.preventDefault();
      advance();
    }, opts);
    stack.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!e.target.closest('.hcard.pos-0')) return;
      down = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId };
    }, opts);
    const endPointer = (e) => {
      if (!down || e.pointerId !== down.id) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y, dt = Date.now() - down.t;
      down = null;
      if (Math.abs(dx) >= 30 && Math.abs(dx) > Math.abs(dy) * 1.1 && dt < 900) {
        lastSwipe = Date.now();
        advance();
      }
    };
    window.addEventListener('pointerup', endPointer, opts);
    window.addEventListener('pointercancel', () => { down = null; }, opts);
    updateCount();
  }
  function renderFeed() {
    stopHeroStack();
    const meta = DATA.meta || {};
    const heroList = [...DATA.problems]
      .sort((a, b) => (HEAT_WEIGHT[b.heat] || 0) - (HEAT_WEIGHT[a.heat] || 0) || (b.evidenceCount || 0) - (a.evidenceCount || 0));
    const heroCards = [0, 1, 2].map((i) => {
      const p = heroList[i % heroList.length];
      if (i === 0) return `<div class="hcard pos-0" data-id="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(p.title)} — tap for next problem">${heroCardBodyHTML(p)}</div>`;
      return `<div class="hcard hcard-back pos-${i}" data-id="${esc(p.id)}" aria-hidden="true">${heroCardBodyHTML(p)}</div>`;
    }).join('');
    const view = $('#view');
    view.innerHTML = `
      <section class="hero">
        <div class="hero-grid">
          <div class="hero-copy">
            <span class="eyebrow"><span class="dot"></span> India-first problem discovery</span>
            <h1>Stop guessing.<br>Start hunting<br><span class="hl">real problems.</span></h1>
            <p class="sub">We mined thousands of real complaints, reviews, job posts and news from India — and turned them into <b>${DATA.problems.length} deep problems</b> with evidence you can show anyone, plus exactly what to build.</p>
            <form class="search-form" id="hero-search" role="search" autocomplete="off">
              <svg viewBox="0 0 24 24" fill="none" stroke="#121212" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>
              <input id="hero-search-input" type="search" name="q" placeholder="Search: UPI fraud, PG deposit, unpaid internship…" aria-label="Search problems" enterkeyhint="search">
              <button type="submit">HUNT</button>
            </form>
            <div class="try-row">
              <span class="try-label">Try:</span>
              <div class="try-chips">
                ${['UPI fraud', 'unpaid internship', 'PG deposit', 'rent deposit', 'health insurance', 'laundry'].map((t) => `<button class="try-chip" type="button" data-try="${esc(t)}">${esc(t)}</button>`).join('')}
              </div>
            </div>
          </div>
          <div class="hero-art">
            <div class="ring" aria-hidden="true"></div>
            <span class="sticker-burst sb1" aria-hidden="true">⚡ Real Evidence</span>
            <span class="sticker-burst sb2" aria-hidden="true">💡 What to Build</span>
            <div class="hstack-wrap">
              <div class="hstack" id="hero-stack">${heroCards}</div>
              <div class="hero-stack-meta">
                <span class="hero-hint">Tap for next problem</span>
                <span class="hero-count" id="hero-count">1 / ${heroList.length}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="stats-bar reveal">
          <div class="stat-box"><div class="num" data-count="${DATA.problems.length}">${DATA.problems.length}</div><div class="lbl">Deep problems + build plans</div></div>
          <div class="stat-box"><div class="num" data-count="${Number(meta.evidenceCount || 0)}" data-suffix="+">${fmt(meta.evidenceCount || 0)}+</div><div class="lbl">Real evidence points mined</div></div>
          <div class="stat-box"><div class="num" data-count="${Number(meta.reviewsMined || 0)}" data-suffix="+">${fmt(meta.reviewsMined || 0)}+</div><div class="lbl">Play Store reviews read line by line</div></div>
          <div class="stat-box"><div class="num" data-count="${Number(meta.sources || 0)}">${meta.sources || 7}</div><div class="lbl">Live data sources mined</div></div>
        </div>

        <div class="match-banner reveal">
          <div>
            <span class="mb-tag">⚡ 10-second match</span>
            <h2>Don't know where to start?</h2>
            <p>Tell us who you are and what you're good at. We'll rank the problems that fit you best — with a ready build plan for your #1 match.</p>
          </div>
          <a class="btn btn-yel" href="#/match" id="banner-match">Find my problems →</a>
        </div>
      </section>

      <section id="feed" aria-label="Problem feed">
        <div class="section-head reveal">
          <div>
            <h2>The problem <em>feed</em></h2>
            <p class="sec-sub">Every problem is backed by real quotes, links and numbers. Filter by source, category, build level (simple / medium / advanced) or who you are.</p>
          </div>
        </div>
        <div class="filters reveal" id="filters" role="group" aria-label="Filter problems"></div>
        <div id="search-note"></div>
        <div class="cards-grid" id="cards" aria-live="polite"></div>
        <div id="empty-slot"></div>
      </section>

      <section aria-label="How ProblemHunt works">
        <div class="section-head reveal">
          <div>
            <h2>How we <em>hunt</em></h2>
            <p class="sec-sub">No surveys. No guesswork. Just real signals from real Indians, turned into things you can actually build.</p>
          </div>
        </div>
        <div class="steps-grid">
          <div class="step-card reveal" style="transition-delay:.0s">
            <div class="s-num">1</div>
            <h3>Mine real complaints</h3>
            <p>We pull Play Store reviews, Google Maps reviews, job posts from Indeed, Upwork &amp; Internshala, Reddit threads, news and X posts — all from India, all with links.</p>
          </div>
          <div class="step-card reveal" style="transition-delay:.08s">
            <div class="s-num">2</div>
            <h3>Turn pain into a build</h3>
            <p>Every problem includes who suffers, why now, the MVP features, the stack, how to make money and how to validate it this week.</p>
          </div>
          <div class="step-card reveal" style="transition-delay:.16s">
            <div class="s-num">3</div>
            <h3>Pick yours &amp; ship</h3>
            <p>Save ideas to My Ideas (no login), share them on X, or run the 10-second matcher to get your top 3 problems ranked for you.</p>
          </div>
        </div>
      </section>
    `;

    feedRefs = {
      heroForm: $('#hero-search'),
      heroInput: $('#hero-search-input'),
      filters: $('#filters'),
      cards: $('#cards'),
      count: null,
      note: $('#search-note'),
      empty: $('#empty-slot'),
    };
    // restore current search text
    feedRefs.heroInput.value = state.filters.q || '';

    // hero search submit
    feedRefs.heroForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = feedRefs.heroInput.value.trim();
      state.filters.q = val;
      mcStart();
      state.searchTrack.started = true;
      updateFeed(true);
      if (state.searchTrack.started) {
        clearTimeout(state.searchTrack.finishTimer);
        state.searchTrack.finishTimer = setTimeout(() => { mcFinish(); state.searchTrack.started = false; }, 650);
      }
    });
    // live typing: subtle filter as you type
    let typeTimer = null;
    feedRefs.heroInput.addEventListener('input', () => {
      const val = feedRefs.heroInput.value;
      if (!state.searchTrack.started) { mcStart(); state.searchTrack.started = true; }
      clearTimeout(typeTimer);
      typeTimer = setTimeout(() => { state.filters.q = val.trim(); updateFeed(true); }, 160);
      clearTimeout(state.searchTrack.finishTimer);
      state.searchTrack.finishTimer = setTimeout(() => {
        if (state.searchTrack.started) { mcFinish(); state.searchTrack.started = false; }
      }, 900);
    });
    // try chips
    $$('[data-try]').forEach((btn) => btn.addEventListener('click', () => {
      const t = btn.getAttribute('data-try');
      feedRefs.heroInput.value = t;
      state.filters.q = t;
      mcStart();
      state.searchTrack.started = true;
      updateFeed(true);
      clearTimeout(state.searchTrack.finishTimer);
      state.searchTrack.finishTimer = setTimeout(() => { mcFinish(); state.searchTrack.started = false; }, 650);
      const feed = $('#feed');
      if (feed) feed.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
    }));
    // banner match link: main action starts here too
    const bannerBtn = $('#banner-match');
    if (bannerBtn) bannerBtn.addEventListener('click', () => mcStart());

    renderFilters();
    updateFeed(false);
    initReveal(view);
    animateCounters(view);
    initHeroStack(view, heroList);
  }

  function renderFilters() {
    const el = feedRefs && feedRefs.filters;
    if (!el) return;
    const c = counts();
    const f = state.filters;
    const cats = Object.keys(c.cat).sort((a, b) => c.cat[b] - c.cat[a] || a.localeCompare(b));
    const personas = ['student', 'freelancer', 'founder', 'jobseeker', 'professional', 'smallbiz'];
    const pill = (group, val, label, n, extraCls = '') => {
      const active = group === 'hot' ? f.hot : f[group] === val;
      const countTxt = n != null ? `<span class="pill-n">${n}</span>` : '';
      return `<button class="pill ${extraCls}${active ? ' on' : ''}" type="button" data-filter="${group}" data-value="${esc(val)}" aria-pressed="${active}">${label}${countTxt}</button>`;
    };
    el.innerHTML = `
      <div class="filter-row">
        <span class="filter-label">Source</span>
        <div class="pills">
          ${pill('src', 'all', 'All', DATA.problems.length)}
          ${Object.entries(SOURCE_META).map(([k, m]) => pill('src', k, `${m.emoji} ${m.label}`, c.src[k] || 0)).join('')}
        </div>
      </div>
      <div class="filter-row">
        <span class="filter-label">Category</span>
        <div class="pills">
          ${pill('cat', 'all', 'All', DATA.problems.length)}
          ${cats.map((cat) => pill('cat', cat, esc(cat), c.cat[cat] || 0)).join('')}
        </div>
      </div>
      <div class="filter-row">
        <span class="filter-label">Build level</span>
        <div class="pills">
          ${pill('diff', 'all', 'All levels', DATA.problems.length)}
          ${Object.entries(DIFF_META).map(([k, m]) => pill('diff', k, `${m.emoji} ${m.label}`, c.diff[k] || 0)).join('')}
        </div>
      </div>
      <div class="filter-row">
        <span class="filter-label">For whom</span>
        <div class="pills">
          ${pill('for', 'all', 'Anyone', DATA.problems.length)}
          ${personas.map((k) => pill('for', k, `${PERSONA_META[k].emoji} ${PERSONA_META[k].label}`, c.for[k] || 0)).join('')}
          ${pill('hot', '1', '🔥 Hot only', null, 'pill-hot')}
        </div>
      </div>
      <div class="filters-foot">
        <div class="result-count" id="result-count"></div>
        <div class="filters-right">
          <label class="sort-wrap">Sort
            <select id="sort-select" aria-label="Sort problems">
              <option value="trending">🔥 Trending</option>
              <option value="evidence">📊 Most evidence</option>
              <option value="easy">⚡ Easiest first</option>
              <option value="az">🔤 A–Z</option>
            </select>
          </label>
          <button class="clear-btn" type="button" id="clear-filters" hidden>✕ Clear filters</button>
        </div>
      </div>
    `;
    const sortSel = $('#sort-select', el);
    if (sortSel) sortSel.value = state.sort;

    el.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter]');
      if (!btn) return;
      const group = btn.getAttribute('data-filter');
      const val = btn.getAttribute('data-value');
      if (group === 'hot') state.filters.hot = !state.filters.hot;
      else state.filters[group] = val;
      syncFilterPills();
      updateFeed(true);
    });
    el.addEventListener('change', (e) => {
      if (e.target.id === 'sort-select') { state.sort = e.target.value; updateFeed(true); }
    });
    const clearBtn = $('#clear-filters', el);
    if (clearBtn) clearBtn.addEventListener('click', () => {
      resetFilters();
      if (feedRefs?.heroInput) feedRefs.heroInput.value = '';
      syncFilterPills();
      updateFeed(true);
    });
  }
  function syncFilterPills() {
    if (!feedRefs?.filters) return;
    const f = state.filters;
    $$('[data-filter]', feedRefs.filters).forEach((btn) => {
      const group = btn.getAttribute('data-filter');
      const val = btn.getAttribute('data-value');
      const active = group === 'hot' ? f.hot : f[group] === val;
      btn.classList.toggle('on', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const sortSel = $('#sort-select', feedRefs.filters);
    if (sortSel) sortSel.value = state.sort;
    const clearBtn = $('#clear-filters', feedRefs.filters);
    if (clearBtn) clearBtn.hidden = !hasActiveFilters();
    if (feedRefs.heroInput && feedRefs.heroInput.value.trim() !== (f.q || '')) feedRefs.heroInput.value = f.q || '';
  }
  function updateFeed(animate = true) {
    if (!feedRefs) return;
    const list = getFiltered();
    const countEl = $('#result-count', feedRefs.filters);
    if (countEl) {
      const total = DATA.problems.length;
      countEl.innerHTML = `<b>${list.length}</b> ${list.length === 1 ? 'problem' : 'problems'} found${list.length !== total ? ` <span style="font-weight:600;color:var(--muted)">of ${total}</span>` : ''}`;
    }
    const clearBtn = $('#clear-filters', feedRefs.filters);
    if (clearBtn) clearBtn.hidden = !hasActiveFilters();

    // search note
    const q = state.filters.q.trim();
    if (feedRefs.note) {
      feedRefs.note.innerHTML = q
        ? `<div class="search-note">Showing matches for <span class="q-chip">“${esc(q)}” <button type="button" id="clear-q" aria-label="Clear search">×</button></span></div>`
        : '';
      const cq = $('#clear-q');
      if (cq) cq.addEventListener('click', () => {
        state.filters.q = '';
        if (feedRefs.heroInput) feedRefs.heroInput.value = '';
        syncFilterPills();
        updateFeed(true);
      });
    }

    if (!list.length) {
      paintGrid(feedRefs.cards, '');
      feedRefs.empty.innerHTML = `
        <div class="empty">
          <div class="big">🕵️</div>
          <h3>No problems match that</h3>
          <p>Try a broader search, or clear a filter or two. Or let the matcher find your best fits.</p>
          <div class="btn-row">
            <button class="btn btn-yel btn-sm" type="button" id="empty-clear">Clear filters</button>
            <a class="btn btn-blue btn-sm" href="#/match">⚡ Find problems for me</a>
          </div>
        </div>`;
      const ec = $('#empty-clear');
      if (ec) ec.addEventListener('click', () => {
        resetFilters();
        if (feedRefs.heroInput) feedRefs.heroInput.value = '';
        syncFilterPills();
        updateFeed(true);
      });
    } else {
      feedRefs.empty.innerHTML = '';
      paintGrid(feedRefs.cards, gridHTML(list, { softFirst: state.sort === 'trending' && !hasActiveFilters() }));
    }
    syncFilterPills();
  }

  // ============================================================
  //  VIEW: DETAIL
  // ============================================================
  const EV_KIND = {
    review: { cls: 'review', icon: '📱' },
    maps: { cls: 'maps', icon: '📍' },
    forum: { cls: 'forum', icon: '💬' },
    news: { cls: 'news', icon: '📰' },
    job: { cls: 'job', icon: '💼' },
    social: { cls: 'social', icon: '🐦' },
  };
  function stars(r) {
    const n = Math.max(1, Math.min(5, Number(r) || 1));
    return '★'.repeat(n) + '☆'.repeat(5 - n);
  }
  function evidenceHTML(p) {
    return (p.evidence || []).map((e) => {
      const k = EV_KIND[e.kind] || EV_KIND.forum;
      const rating = e.rating ? `<span class="stars" aria-label="${e.rating} out of 5 stars">${stars(e.rating)}</span>` : '';
      const link = e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">Read original ↗</a>` : '';
      return `
        <div class="ev-item type-${k.cls}">
          <blockquote>${esc(e.quote)}”</blockquote>
          <div class="ev-meta">
            <span class="src-chip">${k.icon} ${esc(e.type || e.source || 'Source')}</span>
            ${e.source && e.type && e.source !== e.type ? `<span>${esc(e.source)}</span>` : ''}
            ${rating}
            ${e.meta ? `<span>${esc(e.meta)}</span>` : ''}
            ${link}
          </div>
        </div>`;
    }).join('');
  }
  function renderDetail(id) {
    const p = BY_ID.get(id);
    if (!p) return renderNotFound();
    // direct link / refresh / back-button into a detail page still counts as a main action
    if (Date.now() - mcStartedAt > 1500) mcStart();
    const b = p.build || {};
    const savedOn = state.saved.has(p.id);
    const rel = DATA.problems
      .filter((x) => x.id !== p.id)
      .map((x) => ({ x, s: (x.category === p.category ? 2 : 0) + (x.sourceType === p.sourceType ? 1 : 0) + (x.interests || []).filter((i) => (p.interests || []).includes(i)).length }))
      .sort((a, c) => c.s - a.s || (c.x.evidenceCount || 0) - (a.x.evidenceCount || 0))
      .slice(0, 3)
      .map((o) => o.x);
    const shareUrl = `${location.origin}${location.pathname}#/p/${encodeURIComponent(p.id)}`;
    const shareText = `${p.title} — ${p.statLine || 'real evidence + a build plan'}. Found on ProblemHunt:`;

    setMeta(`${p.title} | ProblemHunt`, p.pitch);

    const view = $('#view');
    view.innerHTML = `
      <article class="detail">
        <div class="crumbs">
          <a class="btn btn-ghost btn-sm" href="#/">← Back to feed</a>
        </div>
        <header class="detail-head">
          <div class="badges">${sourceBadge(p.sourceType)}${heatTag(p.heat)}<span class="tag">${esc(p.category)}</span><span class="tag" style="background:var(--white)">📍 ${esc(p.scope || 'India')}</span></div>
          <h1>${esc(p.title)}</h1>
          <p class="lead">${esc(p.pitch)}</p>
          <div class="detail-meta">
            <span class="m-yel">🎯 ${esc(diffLabel(p.difficulty || 'Medium'))} to build</span>
            <span>⏱ ${esc(p.buildTime || '2–4 weeks')}</span>
            <span class="m-pink">💰 ${esc((b.monetization && b.monetization[0]) || 'Multiple options')}</span>
            <span class="m-ink">📊 ${esc(p.statLine || `${fmt(p.evidenceCount || 0)} evidence points`)}</span>
          </div>
        </header>

        <div class="detail-grid">
          <div class="detail-main">
            <section class="panel">
              <div class="panel-title-row">
                <h2><span class="p-emoji">🔍</span> The real evidence</h2>
                <span class="kicker">${esc(p.evidenceLabel || 'Mined from public India sources')}</span>
              </div>
              ${(p.stats || []).length ? `<div class="stat-grid">${p.stats.map((s) => `<div class="stat-tile"><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`).join('')}</div>` : ''}
              <div class="ev-list">${evidenceHTML(p)}</div>
              <p class="ev-note">${esc(p.evidenceNote || 'Quotes are real user posts from public sources, lightly trimmed. Click any link to verify the original.')}</p>
            </section>

            <section class="panel">
              <h2><span class="p-emoji">😤</span> Who suffers</h2>
              <ul class="bullet-list" style="margin-top:12px">${(p.whoSuffers || []).map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
              <div class="why-now-box">
                <p class="mini-h">⏰ Why now</p>
                <p>${esc(p.whyNow || '')}</p>
              </div>
            </section>

            <section class="panel">
              <h2><span class="p-emoji">🧩</span> The problem in depth</h2>
              <div class="two-col-text" style="margin-top:14px">
                <div>
                  <p class="mini-h">What's actually broken</p>
                  <p>${esc(p.problem || p.pitch)}</p>
                </div>
                <div>
                  <p class="mini-h">Where the gap is</p>
                  <p>${esc(p.gap || '')}</p>
                </div>
              </div>
            </section>
          </div>

          <aside class="detail-side">
            <div class="build-panel">
              <div class="build-head">
                <h2>The build</h2>
                <span class="sticker">💡 Your move</span>
              </div>
              <div class="build-body">
                <div class="build-sec">
                  <p class="mini-h">🚀 What to build</p>
                  <p class="what">${esc(b.what || '')}</p>
                </div>
                <div class="build-sec">
                  <p class="mini-h">🧱 MVP features</p>
                  <ul class="bullet-list check">${(b.features || []).map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
                </div>
                <div class="build-sec">
                  <p class="mini-h">🛠️ Stack</p>
                  <div class="stack-chips">${(b.stack || []).map((s) => `<span class="stack-chip">${esc(s)}</span>`).join('')}</div>
                </div>
                <div class="build-sec">
                  <p class="mini-h">💰 How it makes money</p>
                  <ul class="money-list">${(b.monetization || []).map((m) => { const [a, ...rest] = String(m).split('—'); return `<li><b>${esc(a.trim())}</b>${rest.length ? ` <span>${esc(rest.join('—').trim())}</span>` : ''}</li>`; }).join('')}</ul>
                </div>
                <div class="build-sec">
                  <p class="mini-h">🧪 Validate it this week</p>
                  <ul class="bullet-list num">${(b.validation || []).map((v) => `<li>${esc(v)}</li>`).join('')}</ul>
                </div>
                <div class="build-actions">
                  <button class="btn btn-yel btn-block${savedOn ? ' on' : ''}" type="button" data-save="${esc(p.id)}" aria-pressed="${savedOn}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="M6 3.5h12a1 1 0 0 1 1 1V21l-7-4.6L5 21V4.5a1 1 0 0 1 1-1Z"/></svg>
                    <span class="save-label">${savedOn ? 'Saved to My Ideas' : 'Save to My Ideas'}</span>
                  </button>
                  <div class="share-row">
                    <a class="btn btn-ink btn-sm" id="share-x" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}" target="_blank" rel="noopener noreferrer">𝕏 Share on X</a>
                    <button class="btn btn-sm" type="button" id="copy-link">🔗 Copy link</button>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>

        <section class="related" aria-label="Related problems">
          <div class="section-head" style="margin-top:10px">
            <div><h2>Next <em>hunts</em></h2></div>
          </div>
          <div class="cards-grid" id="related-grid">${rel.map((x, i) => cardHTML(x, i)).join('')}</div>
        </section>
      </article>
    `;

    // buttons inside detail
    const saveBtn = $('[data-save]', view);
    if (saveBtn) saveBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleSave(p.id, saveBtn); const lbl = $('.save-label', saveBtn); if (lbl) lbl.textContent = state.saved.has(p.id) ? 'Saved to My Ideas' : 'Save to My Ideas'; });
    const copyBtn = $('#copy-link');
    if (copyBtn) copyBtn.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(shareUrl); showToast('Link copied — go share it!'); }
      catch { window.prompt('Copy this link:', shareUrl); }
    });
    const shareX = $('#share-x');
    if (shareX) shareX.addEventListener('click', () => { if (!window.mindcase) return; });

    initReveal(view);
    window.scrollTo({ top: 0, behavior: 'auto' });
    setTimeout(mcFinish, 380);
  }

  function renderNotFound() {
    setMeta('Not found | ProblemHunt', 'This problem could not be found on ProblemHunt.');
    $('#view').innerHTML = `
      <div class="page-head-simple"><h1>404 — LOST IN THE <em>HUNT</em></h1></div>
      <div class="empty">
        <div class="big">🧭</div>
        <h3>That problem isn't here</h3>
        <p>It may have moved, or the link is off. Head back to the feed and keep hunting.</p>
        <div class="btn-row"><a class="btn btn-yel" href="#/">← Back to feed</a><a class="btn btn-blue" href="#/match">⚡ Match me</a></div>
      </div>`;
  }

  // ============================================================
  //  VIEW: MATCH (main action)
  // ============================================================
  function renderMatch() {
    setMeta('Find problems for me | ProblemHunt', 'Tell us who you are and what you are good at — get India-first problems ranked for you, with a build plan for your #1 match.');
    const view = $('#view');
    const ms = state.match;
    if (state.matchResult) return renderMatchResults(state.matchResult);

    const opt = (group, value, emoji, label) => {
      const on = group === 'persona' ? ms.persona === value : group === 'skills' ? ms.skills.includes(value) : ms.effort === value;
      return `<button class="opt${on ? ' on' : ''}" type="button" data-mgroup="${group}" data-mvalue="${esc(value)}" aria-pressed="${on}"><span class="em">${emoji}</span><span>${esc(label)}</span><span class="tick">✓</span></button>`;
    };

    view.innerHTML = `
      <section class="match-wrap match-quiz">
        <div class="match-hero">
          <span class="eyebrow"><span class="dot"></span> 10-second problem matcher</span>
          <h1>Find problems <em>for you</em></h1>
          <p>Answer 3 quick questions. We'll rank the India-first problems that fit your skills, time and hustle — and hand you a build plan for your #1 match.</p>
        </div>
        <div class="match-card" id="match-form">
          <div class="q-cards">
            <div class="q-step">
              <div class="q-head">
                <p class="q-title"><span class="q-num">1</span><span class="q-text">Who are you?</span></p>
                <span class="q-hint">Pick one</span>
              </div>
              <div class="opt-grid">
                ${Object.entries(PERSONA_META).filter(([k]) => k !== 'anyone').map(([k, m]) => opt('persona', k, m.emoji, m.label)).join('')}
                ${opt('persona', 'anyone', '🙌', 'Just exploring')}
              </div>
            </div>
            <div class="q-step">
              <div class="q-head">
                <p class="q-title"><span class="q-num">2</span><span class="q-text">What's your superpower?</span></p>
                <span class="q-hint">Pick up to 2</span>
              </div>
              <div class="opt-grid">
                ${Object.entries(SKILL_META).map(([k, m]) => opt('skills', k, m.emoji, m.label)).join('')}
              </div>
            </div>
            <div class="q-step">
              <div class="q-head">
                <p class="q-title"><span class="q-num">3</span><span class="q-text">How much time can you give it?</span></p>
                <span class="q-hint">Pick one</span>
              </div>
              <div class="opt-grid">
                ${Object.entries(EFFORT_META).map(([k, m]) => opt('effort', k, m.emoji, m.label)).join('')}
              </div>
            </div>
          </div>
          <div class="match-submit-row">
            <button class="btn btn-yel btn-big" type="button" id="match-submit" ${!ms.persona || !ms.skills.length ? 'disabled' : ''}>⚡ Show my problems</button>
            <span class="hint" id="match-hint">${!ms.persona ? 'Pick who you are to start' : !ms.skills.length ? 'Now pick at least one superpower' : 'Ready! 100% free, no login needed.'}</span>
          </div>
        </div>
      </section>`;

    const form = $('#match-form');
    form.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mgroup]');
      if (!btn) return;
      const g = btn.getAttribute('data-mgroup');
      const v = btn.getAttribute('data-mvalue');
      if (g === 'persona') ms.persona = v;
      else if (g === 'effort') ms.effort = v;
      else if (g === 'skills') {
        const idx = ms.skills.indexOf(v);
        if (idx >= 0) ms.skills.splice(idx, 1);
        else if (ms.skills.length < 2) ms.skills.push(v);
        else { showToast('Pick up to 2 superpowers — tap one to swap it out'); return; }
      }
      // update option classes
      $$('[data-mgroup="' + g + '"]', form).forEach((b) => {
        const bv = b.getAttribute('data-mvalue');
        const on = g === 'persona' ? ms.persona === bv : g === 'skills' ? ms.skills.includes(bv) : ms.effort === bv;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      const submit = $('#match-submit', form);
      const hint = $('#match-hint', form);
      const ready = !!(ms.persona && ms.skills.length);
      submit.disabled = !ready;
      submit.classList.toggle('btn-big', ready);
      hint.textContent = !ms.persona ? 'Pick who you are to start' : !ms.skills.length ? 'Now pick at least one superpower' : 'Ready! 100% free, no login needed.';
    });
    const submit = $('#match-submit', form);
    submit.addEventListener('click', () => {
      if (!ms.persona || !ms.skills.length) return;
      mcStart();
      runMatchScan();
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function computeMatches(ms) {
    const eff = {
      easy: { Easy: 18, Medium: 7, Hard: 2 },
      medium: { Easy: 13, Medium: 18, Hard: 8 },
      big: { Easy: 10, Medium: 15, Hard: 18 },
      any: { Easy: 14, Medium: 14, Hard: 14 },
    }[ms.effort || 'any'];
    const scored = DATA.problems.map((p) => {
      let s = 0;
      if ((p.personas || []).includes(ms.persona)) s += 38;
      else if ((p.personas || []).includes('anyone')) s += 24;
      else s += 10;
      const hits = (ms.skills || []).filter((k) => (p.skills || []).includes(k));
      s += (ms.skills.length ? (hits.length / ms.skills.length) * 34 : 17);
      s += eff[p.difficulty] ?? 12;
      s += (HEAT_WEIGHT[p.heat] || 1) * 3.3; // 3.3 / 6.6 / 9.9
      return { p, score: s, hits };
    });
    scored.sort((a, b) => b.score - a.score || (b.p.evidenceCount || 0) - (a.p.evidenceCount || 0));
    const top = scored.slice(0, 6);
    const max = top[0]?.score || 100;
    return top.map((o, i) => ({
      ...o,
      pct: Math.max(58, Math.min(98, Math.round(58 + (o.score / max) * 40 - i * 1.5))),
    }));
  }

  function runMatchScan() {
    const view = $('#view');
    const ms = state.match;
    const lines = [
      `Reading ${fmt(DATA.meta.evidenceCount || 0)} real evidence points…`,
      `Filtering for ${(PERSONA_META[ms.persona] || {}).label || 'you'} + ${ms.skills.map((s) => SKILL_META[s]?.label || s).join(' + ')}…`,
      'Ranking problems by fit, heat & build effort…',
    ];
    view.innerHTML = `
      <section class="match-wrap">
        <div class="scan-box" role="status" aria-live="polite">
          <div class="radar" aria-hidden="true"></div>
          <h3>Hunting for your problems…</h3>
          <ul class="scan-lines" id="scan-lines">${lines.map((l, i) => `<li data-i="${i}"><span class="ic">✓</span><span>${esc(l)}</span></li>`).join('')}</ul>
          <div class="scan-bar"><i></i></div>
        </div>
      </section>`;
    const stepDelay = prefersReduced ? 80 : 380;
    lines.forEach((_, i) => setTimeout(() => {
      const li = $(`#scan-lines li[data-i="${i}"]`);
      if (li) li.classList.add('done');
    }, 200 + i * stepDelay));
    setTimeout(() => {
      state.matchResult = computeMatches(ms);
      renderMatchResults(state.matchResult);
      setTimeout(mcFinish, 420);
    }, prefersReduced ? 350 : 1550);
  }

  function renderMatchResults(results) {
    setMeta('Your problem matches | ProblemHunt', 'Your top India-first problems, ranked by fit — with a build plan for your #1 match.');
    const view = $('#view');
    const ms = state.match;
    const top = results[0];
    const rest = results.slice(1);
    const p = top.p;
    const q = quoteText(p);
    const b = p.build || {};
    const savedOn = state.saved.has(p.id);
    const personaLabel = (PERSONA_META[ms.persona] || {}).label || 'You';
    const why = [
      `For ${personaLabel.toLowerCase()}`,
      ...(top.hits || []).map((k) => SKILL_META[k]?.why || SKILL_META[k]?.label),
      ms.effort !== 'any' ? `${EFFORT_META[ms.effort].emoji} ${EFFORT_META[ms.effort].label} build` : `${diffLabel(p.difficulty)} build`,
      HEAT_META[p.heat]?.label || 'Real demand',
    ].filter(Boolean);

    view.innerHTML = `
      <section class="match-wrap match-results">
        <div class="res-head">
          <div>
            <span class="eyebrow"><span class="dot"></span> Matched in 10 seconds</span>
            <h1>Your top <em>problems</em></h1>
            <p class="res-sub">Ranked for a ${esc(personaLabel.toLowerCase())} who's good at ${esc(ms.skills.map((s) => SKILL_META[s]?.label || s).join(' + '))} — ${esc((ms.effort !== 'any' && EFFORT_META[ms.effort] ? EFFORT_META[ms.effort].label : 'any timeline').toLowerCase())}.</p>
          </div>
          <button class="btn btn-sm" type="button" id="retake-top">↺ Retake</button>
        </div>

        <article class="top-pick">
          <div class="tp-score"><div><b>${top.pct}%</b><span>match</span></div></div>
          <span class="tp-label">🏆 Your #1 match</span>
          <h2>${esc(p.title)}</h2>
          <p class="tp-pitch">${esc(p.pitch)}</p>
          ${q ? `<blockquote class="tp-quote">“${esc(q.text)}”<cite>— ${esc(q.source)}${q.meta ? ' · ' + esc(q.meta) : ''}</cite></blockquote>` : ''}
          <div class="tp-why">${why.map((w) => `<span>✓ ${esc(w)}</span>`).join('')}</div>
          <div class="tp-build"><b>🚀 What you could build</b>${esc(b.what || '')}</div>
          <div class="tp-actions">
            <a class="btn btn-yel" href="#/p/${esc(p.id)}">See full evidence + build plan →</a>
            <button class="btn btn-white${savedOn ? ' on' : ''}" type="button" data-save="${esc(p.id)}" aria-pressed="${savedOn}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="M6 3.5h12a1 1 0 0 1 1 1V21l-7-4.6L5 21V4.5a1 1 0 0 1 1-1Z"/></svg>
              <span class="save-label">${savedOn ? 'Saved' : 'Save idea'}</span>
            </button>
          </div>
        </article>

        <div class="section-head" style="margin-top:26px">
          <div><h2>Also worth a <em>look</em></h2></div>
        </div>
        <div class="diff-filter" role="group" aria-label="Show matches by build level">
          <span class="diff-filter-label">Show me:</span>
          ${['all', 'Easy', 'Medium', 'Hard'].map((k) => {
            const n = k === 'all' ? rest.length : rest.filter((r) => (r.p.difficulty || 'Medium') === k).length;
            const label = k === 'all' ? 'All levels' : `${DIFF_META[k].emoji} ${DIFF_META[k].label}`;
            return `<button class="pill diff-pill${k === 'all' ? ' on' : ''}" type="button" data-diff-filter="${k}" aria-pressed="${k === 'all'}">${label}<span class="pill-n">${n}</span></button>`;
          }).join('')}
        </div>
        <div class="cards-grid res-grid" id="match-grid">${rest.map((r, i) => cardHTML(r.p, i, { soft: i === 0 })).join('')}</div>
        <div id="match-empty"></div>

        <div class="res-retake"><button class="btn" type="button" id="retake-bottom">↺ Retake the matcher</button></div>
      </section>`;

    $$('[data-save]', view).forEach((btn) => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSave(btn.getAttribute('data-save'), btn);
    }));
    const retake = () => {
      state.matchResult = null;
      state.match = { persona: null, skills: [], effort: 'any' };
      renderMatch();
    };
    $('#retake-top')?.addEventListener('click', retake);
    $('#retake-bottom')?.addEventListener('click', retake);

    // build-level filter for the "also worth a look" results
    const diffBar = $('.diff-filter', view);
    const matchGrid = $('#match-grid', view);
    const matchEmpty = $('#match-empty', view);
    const paintRest = (filter) => {
      const list = rest.filter((r) => filter === 'all' || (r.p.difficulty || 'Medium') === filter);
      if (matchGrid) matchGrid.innerHTML = list.map((r, i) => cardHTML(r.p, i, { soft: i === 0 })).join('');
      if (matchEmpty) {
        matchEmpty.innerHTML = list.length ? '' : `
          <div class="empty" style="padding:28px 20px">
            <div class="big">🎯</div>
            <h3>No ${esc(diffLabel(filter))} problems in these matches</h3>
            <p>Your top matches skew ${esc(diffLabel(top.p.difficulty || 'Medium'))}. Try “All levels”, retake with a ${esc(diffLabel(filter) === 'Simple' ? 'weekend' : 'bigger')} timeline, or browse the feed filter.</p>
            <div class="btn-row">
              <button class="btn btn-yel btn-sm" type="button" data-diff-reset>Show all levels</button>
              <a class="btn btn-blue btn-sm" href="#/">Browse all problems →</a>
            </div>
          </div>`;
        const resetBtn = $('[data-diff-reset]', matchEmpty);
        if (resetBtn) resetBtn.addEventListener('click', () => diffBar?.querySelector('[data-diff-filter="all"]')?.click());
      }
    };
    if (diffBar) {
      diffBar.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-diff-filter]');
        if (!btn) return;
        $$('[data-diff-filter]', diffBar).forEach((b) => {
          const on = b === btn;
          b.classList.toggle('on', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        paintRest(btn.getAttribute('data-diff-filter'));
      });
    }
    initReveal(view);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // ============================================================
  //  VIEW: SAVED
  // ============================================================
  function renderSaved() {
    setMeta('My saved ideas | ProblemHunt', 'Your saved India-first startup problems with evidence and build plans — stored on this device, no login needed.');
    const view = $('#view');
    const savedList = [...state.saved].map((id) => BY_ID.get(id)).filter(Boolean);
    view.innerHTML = `
      <section>
        <div class="page-head-simple">
          <span class="eyebrow"><span class="dot"></span> Saved on this device · no login</span>
          <h1>My saved <em>ideas</em></h1>
          <p>${savedList.length ? `You've saved ${savedList.length} ${savedList.length === 1 ? 'problem' : 'problems'}. Open one for the evidence and build plan, or keep hunting.` : 'Your shortlist lives here. Save any problem from the feed or your match results and it will show up here — even after you close the tab.'}</p>
        </div>
        ${savedList.length
          ? `<div class="cards-grid" style="margin-top:26px" id="saved-grid">${savedList.map((p, i) => cardHTML(p, i, { soft: i === 0 })).join('')}</div>
             <div class="empty" style="margin-top:22px;padding:26px 20px">
               <h3 style="font-size:19px">Want more options?</h3>
               <p>Run the 10-second matcher to see which other problems fit your skills.</p>
               <div class="btn-row"><a class="btn btn-yel btn-sm" href="#/match">⚡ Find problems for me</a><a class="btn btn-blue btn-sm" href="#/">← Back to feed</a></div>
             </div>`
          : `<div class="empty" style="margin-top:26px">
               <div class="big">🔖</div>
               <h3>Nothing saved yet</h3>
               <p>Tap the Save button on any problem card and it will appear here.</p>
               <div class="btn-row"><a class="btn btn-yel" href="#/">🔎 Hunt problems</a><a class="btn btn-blue" href="#/match">⚡ Find problems for me</a></div>
             </div>`}
      </section>`;
    initReveal(view);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // ============================================================
  //  ROUTER
  // ============================================================
  function route() {
    stopHeroStack();
    const r = parseHash();
    setNav(r.name);
    if (r.name === 'feed') {
      // footer source links / shared search links: #/?src=online&q=...
      if (r.params.has('src')) state.filters.src = r.params.get('src');
      if (r.params.has('q')) state.filters.q = r.params.get('q') || '';
      if (r.params.has('for')) state.filters.for = r.params.get('for');
      if (r.params.has('cat')) state.filters.cat = r.params.get('cat');
      if (r.params.has('hot')) state.filters.hot = true;
      setMeta('ProblemHunt — Real problems in India worth building, backed by real evidence', 'ProblemHunt mines real complaints, reviews, job posts and news from India into deep, buildable startup problems with evidence and what to build.');
      renderFeed();
    } else if (r.name === 'detail') {
      renderDetail(r.id);
    } else if (r.name === 'match') {
      renderMatch();
    } else if (r.name === 'saved') {
      renderSaved();
    } else {
      renderNotFound();
    }
  }

  // ---------- global delegated events ----------
  document.addEventListener('click', (e) => {
    const saveBtn = e.target.closest('[data-save]');
    if (saveBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = saveBtn.getAttribute('data-save');
      toggleSave(id, saveBtn);
      return;
    }
    const card = e.target.closest('.card');
    if (card) {
      // let real links inside cards behave normally (title link, related links)
      const a = e.target.closest('a');
      if (a) { mcStart(); return; }
      mcStart();
      location.hash = `#/p/${encodeURIComponent(card.getAttribute('data-id'))}`;
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest && e.target.closest('.card');
    if (!card || e.target.closest('a, button')) return;
    e.preventDefault();
    mcStart();
    location.hash = `#/p/${encodeURIComponent(card.getAttribute('data-id'))}`;
  });
  window.addEventListener('hashchange', route);

  // ---------- boot ----------
  async function boot() {
    try {
      const res = await fetch('/data/problems.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      DATA = await res.json();
      DATA.problems = DATA.problems || [];
      BY_ID = new Map(DATA.problems.map((p) => [p.id, p]));
      DATA.problems.forEach((p) => haystacks.set(p.id, buildHaystack(p)));
    } catch (err) {
      $('#view').innerHTML = `<div class="empty" style="margin-top:30px"><div class="big">⚠️</div><h3>Couldn't load problems</h3><p>Refresh the page to try again.</p></div>`;
      console.error(err);
      return;
    }
    loadSaved();
    syncSavedUI();
    route();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

