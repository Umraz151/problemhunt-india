#!/usr/bin/env node
// Builds a shortlist of citable evidence from raw harvested JSON.
// Output: data/evidence-index.json (ref -> evidence) and data/evidence-list.txt (human-readable)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, 'data', 'raw');
const OUT_INDEX = path.join(ROOT, 'data', 'evidence-index.json');
const OUT_LIST = path.join(ROOT, 'data', 'evidence-list.txt');

const read = (name) => {
  const p = path.join(RAW, name);
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
};
const clean = (s) => String(s ?? '')
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<')
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '')
  .replace(/\s+/g, ' ')
  .trim();
const trimTo = (s, max = 400) => {
  s = clean(s);
  if (s.length <= max) return s;
  let cut = s.slice(0, max);
  const lastStop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  if (lastStop > max * 0.55) cut = cut.slice(0, lastStop + 1);
  return cut.trim().replace(/[,;:\-–\s]+$/, '') + '…';
};
const dateOf = (s) => (s ? String(s).slice(0, 10) : '');
const monthYear = (s) => {
  const d = new Date(s);
  if (isNaN(d)) return '';
  return d.toLocaleString('en-IN', { month: 'short', year: 'numeric' });
};
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const index = {};
const listLines = [];
function add(ref, ev) {
  index[ref] = ev;
  listLines.push(`[${ref}] (${ev.kind}) ${ev.quote.slice(0, 190)} | ${ev.source} | ${ev.meta} | ${ev.url || ''}`);
}

const ratingWords = (n) => (n ? `${n}★` : '');

// ---------- 1. Play Store reviews (negative, substantive) ----------
for (const f of fs.readdirSync(RAW).filter((f) => /^play__.*\.json$/.test(f))) {
  const app = f.replace('play__', '').replace('.json', '');
  const j = read(f);
  if (!j) continue;
  const appNames = { irctc: 'IRCTC Rail Connect', ola: 'Ola Cabs', rapido: 'Rapido', zepto: 'Zepto', swiggy: 'Swiggy', zomato: 'Zomato', blinkit: 'Blinkit', practo: 'Practo', makemytrip: 'MakeMyTrip', flipkart: 'Flipkart', groww: 'Groww', paytm: 'Paytm', phonepe: 'PhonePe', urbancompany: 'Urban Company' };
  const appName = appNames[app] || app;
  const rows = (j.data || []).filter((r) => Number(r.rating) <= 2 && clean(r.reviewText).length >= 70);
  rows.sort((a, b) => (Number(a.rating) - Number(b.rating)) || (Number(b.helpfulVotes || 0) - Number(a.helpfulVotes || 0)) || (clean(b.reviewText).length - clean(a.reviewText).length));
  const seen = new Set();
  const picked = [];
  for (const r of rows) {
    const txt = clean(r.reviewText);
    // skip non-Latin script reviews (keep them only if nothing else)
    if (/[\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F\u0D00-\u0D7F\u0A80-\u0AFF\u0B00-\u0B7F\u0980-\u09FF\u0A00-\u0A7F]/.test(txt) && picked.length >= 2) continue;
    const key = txt.slice(0, 40).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push(r);
    if (picked.length >= 5) break;
  }
  picked.forEach((r, i) => {
    const ref = `play-${app}-${String(i + 1).padStart(2, '0')}`;
    add(ref, {
      kind: 'review', type: 'Play Store review', source: appName, quote: trimTo(r.reviewText, 360),
      meta: `${ratingWords(Number(r.rating))} · ${monthYear(r.posted) || dateOf(r.posted)}`, rating: Number(r.rating) || undefined,
      url: r.reviewUrl || '', date: dateOf(r.posted),
    });
  });
  listLines.push('');
}

// ---------- 2. Google Maps reviews (low-star, by category) ----------
for (const f of fs.readdirSync(RAW).filter((f) => /^mapsrev__.*\.json$/.test(f))) {
  const cat = f.split('__')[1];
  const j = read(f);
  if (!j) continue;
  const biz = j.meta?.businessName || 'local business';
  const placeMeta = j.meta || {};
  const rows = (j.data || []).filter((r) => Number(r.stars) <= 2 && clean(r.reviewText).length >= 60);
  rows.sort((a, b) => (Number(a.stars) - Number(b.stars)) || (clean(b.reviewText).length - clean(a.reviewText).length));
  rows.slice(0, 5).forEach((r, i) => {
    const m = /mapsrev__([a-z-]+)__(\d+)/.exec(f);
    const ref = `maps-${cat}-${m ? m[2] : '1'}-${i + 1}`;
    add(ref, {
      kind: 'maps', type: 'Google Maps review', source: biz, quote: trimTo(r.reviewText, 330),
      meta: `${ratingWords(Number(r.stars))} · ${monthYear(r.postedAt) || dateOf(r.postedAt)}`, rating: Number(r.stars) || undefined,
      url: r.reviewUrl || '', date: dateOf(r.postedAt),
    });
  });
}

// places meta snapshot by category (for stats: how many places reviewed, avg rating)
const placesMeta = {};
for (const f of fs.readdirSync(RAW).filter((f) => /^maps_places__.*\.json$/.test(f))) {
  const cat = f.replace('maps_places__', '').replace('.json', '');
  const j = read(f);
  if (j?.data) placesMeta[cat] = j.data.map((p) => ({ name: p.businessName, rating: p.rating, reviews: p.reviews, placeUrl: p.placeUrl }));
}

// ---------- 3. Indeed jobs ----------
for (const f of fs.readdirSync(RAW).filter((f) => /^indeed__.*\.json$/.test(f))) {
  const kw = f.replace('indeed__', '').replace('.json', '');
  const j = read(f);
  if (!j) continue;
  const rows = (j.data || []).slice(0, 25);
  // prefer jobs with explicit salaryMin
  const sorted = [...rows].sort((a, b) => Number(!!b.salaryMin) - Number(!!a.salaryMin) || Number(a.salaryMin || 9e9) - Number(b.salaryMin || 9e9));
  const picked = sorted.slice(0, 3);
  picked.forEach((r, i) => {
    const ref = `indeed-${kw}-${String(i + 1).padStart(2, '0')}`;
    const loc = [r.city, r.state].filter(Boolean).join(', ') || (r.workplaceType === 'remote' ? 'Remote' : 'India');
    add(ref, {
      kind: 'job', type: 'Indeed job post', source: r.companyName || 'Employer', quote: trimTo(r.jobDescription || r.jobTitle, 300),
      meta: `${r.jobTitle} · ${loc} · ${r.salaryText || (r.salaryMin ? `₹${Number(r.salaryMin).toLocaleString('en-IN')}+` : 'salary not listed')}`,
      url: r.jobUrl || '', date: dateOf(r.posted),
    });
  });
  listLines.push('');
}

// ---------- 4. Internshala ----------
for (const f of fs.readdirSync(RAW).filter((f) => /^internshala__.*\.json$/.test(f))) {
  const kw = f.replace('internshala__', '').replace('.json', '');
  const j = read(f);
  if (!j) continue;
  const rows = [...(j.data || [])].sort((a, b) => Number(a.salaryMin || 9e9) - Number(b.salaryMin || 9e9));
  rows.slice(0, 3).forEach((r, i) => {
    const ref = `intern-${kw}-${String(i + 1).padStart(2, '0')}`;
    add(ref, {
      kind: 'job', type: 'Internshala listing', source: r.company || 'Company', quote: trimTo(r.description || r.jobTitle, 280),
      meta: `${r.jobTitle} · ${r.location || (r.workFromHome ? 'Work from home' : 'India')} · ${r.salaryText || 'unpaid'}${r.duration ? ` · ${r.duration}` : ''}`,
      url: r.jobUrl || '', date: dateOf(r.posted),
    });
  });
  listLines.push('');
}

// ---------- 5. Upwork ----------
for (const f of fs.readdirSync(RAW).filter((f) => /^upwork__.*\.json$/.test(f))) {
  const kw = f.replace('upwork__', '').replace('.json', '');
  const j = read(f);
  if (!j) continue;
  [...(j.data || [])].slice(0, 3).forEach((r, i) => {
    const ref = `upwork-${kw}-${String(i + 1).padStart(2, '0')}`;
    const budget = r.fixedBudget ? `$${typeof r.fixedBudget === 'object' ? (r.fixedBudget.amount ?? JSON.stringify(r.fixedBudget)) : r.fixedBudget} fixed` : (r.hourlyRateMin ? `$${r.hourlyRateMin}–${r.hourlyRateMax || '?'}/hr` : 'budget open');
    add(ref, {
      kind: 'job', type: 'Upwork job post', source: 'Upwork client', quote: trimTo(r.jobDescription || r.jobTitle, 280),
      meta: `${r.jobTitle} · ${budget}`, url: r.jobUrl || '', date: dateOf(r.posted),
    });
  });
  listLines.push('');
}

// ---------- 6. News ----------
for (const f of fs.readdirSync(RAW).filter((f) => /^news__.*\.json$/.test(f))) {
  const kw = f.replace('news__', '').replace('.json', '');
  const j = read(f);
  if (!j) continue;
  (j.data || []).forEach((r, i) => {
    const ref = `news-${slug(kw)}-${String(i + 1).padStart(2, '0')}`;
    add(ref, {
      kind: 'news', type: 'News', source: r.source || 'News', quote: clean(r.title),
      meta: `${r.source} · ${monthYear(r.publishedAt) || dateOf(r.publishedAt)}`, url: r.articleUrl || '', date: dateOf(r.publishedAt),
    });
  });
  listLines.push('');
}

// ---------- 7. Twitter / X ----------
const twFilters = {
  'twitter__health-insurance-claim-rejected-is-retweet-lang-en': /(reject|denied|cashless|claim|policy|congenital|consumer court|max bupa|star health|icici|aditya birla|care health|manipal)/i,
  'twitter__upi-fraud-is-retweet-lang-en': /(fraud|scam|1930|refund|rbi|unauthori|upi|cyber|bank)/i,
  'twitter__unpaid-internship-is-retweet-lang-en': /(unpaid internship|intern)/i,
};
for (const [f, rx] of Object.entries(twFilters)) {
  const kw = f.replace(/^twitter__/, '').replace(/-is-retweet-lang-en$/, '').replace('.json', '');
  const j = read(f);
  if (!j) continue;
  const rows = (j.data || []).filter((r) => rx.test(clean(r.tweetText))).sort((a, b) => Number(b.likes || 0) + Number(b.views || 0) / 50 - (Number(a.likes || 0) + Number(a.views || 0) / 50));
  rows.slice(0, 5).forEach((r, i) => {
    const ref = `tw-${slug(kw)}-${String(i + 1).padStart(2, '0')}`;
    const handle = r.author?.handle || r.author?.username || r.author?.userName || '';
    add(ref, {
      kind: 'social', type: 'Post on X', source: handle ? '@' + String(handle).replace(/^@/, '') : 'X user', quote: trimTo(r.tweetText, 300),
      meta: `${monthYear(r.postedDate) || dateOf(r.postedDate)} · ${Number(r.likes || 0)} likes`, url: r.tweetUrl || '', date: dateOf(r.postedDate),
    });
  });
  listLines.push('');
}

// ---------- 8. Reddit ----------
const redditFilter = {
  'reddit__upi-fraud-refund': /(india|upi|rupee|₹|bank|fir|cyber|1930|lien)/i,
};
for (const f of fs.readdirSync(RAW).filter((f) => /^reddit__.*\.json$/.test(f))) {
  const kw = f.replace('reddit__', '').replace('.json', '');
  const j = read(f);
  if (!j) continue;
  let rows = j.data || [];
  if (f.includes('upi-fraud-refund')) rows = rows.filter((r) => /(LegalAdviceIndia|IndianCyberHub|r\/UPI|India)/i.test(r.subreddit || ''));
  if (f.includes('elderly')) rows = rows.filter((r) => Number(r.upvotes || 0) > 100);
  rows.slice(0, 4).forEach((r, i) => {
    const ref = `reddit-${slug(kw)}-${String(i + 1).padStart(2, '0')}`;
    add(ref, {
      kind: 'forum', type: 'Reddit', source: 'r/' + (r.subreddit || 'india'), quote: trimTo(r.title, 240),
      meta: `${Number(r.upvotes || 0)} upvotes · ${Number(r.commentCount || 0)} comments · ${monthYear(r.posted) || dateOf(r.posted)}`,
      url: r.redditUrl || '', date: dateOf(r.posted),
    });
  });
  listLines.push('');
}

fs.writeFileSync(OUT_INDEX, JSON.stringify({ generatedAt: new Date().toISOString(), placesMeta, index }, null, 2));
fs.writeFileSync(OUT_LIST, listLines.join('\n'));
console.log('refs:', Object.keys(index).length, '->', OUT_INDEX, OUT_LIST);
const groups = {};
for (const k of Object.keys(index)) { const g = k.split('-').slice(0, 2).join('-'); groups[g] = (groups[g] || 0) + 1; }
console.log(groups);
