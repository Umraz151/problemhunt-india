#!/usr/bin/env node
// Runs a group of Mindcase jobs with concurrency, skips already-fetched outputs, logs every charge.
// Usage: node scripts/harvest.mjs <group> [concurrency]
import fs from 'node:fs';
import path from 'node:path';
import { run, balance } from './mc.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, 'data', 'raw');
const LEDGER = path.join(ROOT, 'data', 'ledger.jsonl');
fs.mkdirSync(RAW, { recursive: true });

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);

// ---------------- plan definitions ----------------
const APPS = [
  ['irctc', 'cris.org.in.prs.ima'],
  ['paytm', 'net.one97.paytm'],
  ['phonepe', 'com.phonepe.app'],
  ['swiggy', 'in.swiggy.android'],
  ['zomato', 'com.application.zomato'],
  ['blinkit', 'com.grofers.customerapp'],
  ['zepto', 'com.zeptoconsumerapp'],
  ['ola', 'com.olacabs.customer'],
  ['rapido', 'com.rapido.passenger'],
  ['urbancompany', 'com.urbanclap.customer'],
  ['practo', 'com.practo.fabric'],
  ['groww', 'com.nextbillion.groww'],
  ['makemytrip', 'com.makemytrip'],
  ['flipkart', 'com.flipkart.android'],
];

const MAPS_CATEGORIES = [
  ['diagnostic-lab', 'diagnostic lab'],
  ['medical-store', 'medical store'],
  ['salon', 'salon'],
  ['gym', 'gym'],
  ['tiffin-service', 'tiffin service'],
  ['coaching-classes', 'coaching classes'],
  ['car-repair', 'car repair garage'],
  ['packers-movers', 'packers and movers'],
  ['pg-hostel', 'PG hostel'],
  ['laundry', 'laundry service'],
];

const INDEED_KEYWORDS = [
  'data entry', 'back office', 'gst', 'tally', 'billing', 'whatsapp', 'social media', 'video editing',
  'graphic designer', 'customer support', 'telecalling', 'inventory', 'dispatch', 'personal assistant',
  'excel', 'digital marketing',
];

const UPWORK_QUERIES = ['whatsapp automation', 'excel vba', 'web scraping', 'shopify store'];
const INTERNSHALA_QUERIES = ['social media', 'video editing'];
const REDDIT_QUERIES = ['UPI fraud refund', 'unpaid internship', 'elderly parents care', 'rent deposit not refunded'];
const NEWS_QUERIES = ['unpaid internships India', 'UPI fraud refund', 'elderly care India', 'rent deposit dispute India'];
const TWITTER_QUERIES = [
  'UPI fraud -is:retweet lang:en',
  'unpaid internship -is:retweet lang:en',
  'health insurance claim rejected -is:retweet lang:en',
];
const TREND_KEYWORDS = ['UPI fraud', 'health insurance claim', 'unpaid internship', 'tiffin service', 'old age home', 'EV charging station', 'laundry service'];

function mapsReviewJobs() {
  const jobs = [];
  const files = fs.readdirSync(RAW).filter((f) => f.startsWith('maps_places__') && f.endsWith('.json'));
  for (const f of files) {
    const cat = f.replace('maps_places__', '').replace('.json', '');
    const j = JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8'));
    (j.data || []).slice(0, 3).forEach((p, i) => {
      if (!p.placeUrl) return;
      jobs.push({
        name: `mapsrev__${cat}__${i + 1}`,
        api: 'google-maps/reviews',
        params: { urls: p.placeUrl, maxReviews: 12, sortBy: 'lowestRanking' },
        meta: { category: cat, placeIndex: i + 1, businessName: p.businessName, placeRating: p.rating, placeReviews: p.reviews, placeUrl: p.placeUrl, address: p.address, phone: p.phone, website: p.website },
      });
    });
  }
  return jobs;
}

function jobsFor(group) {
  switch (group) {
    case 'micro':
      return [
        { name: 't_maps_reviews', api: 'google-maps/reviews', params: { urls: 'https://www.google.com/maps/place/?q=place_id:ChIJDxXV7JbP5zsRTRHzEjAGglA', maxReviews: 3, sortBy: 'newest' } },
        { name: 't_play_rating', api: 'google/play/reviews', params: { inputs: 'cris.org.in.prs.ima', maxResults: 10, country: 'IN', language: 'en', sortBy: 'RATING' } },
        { name: 't_indeed_india', api: 'indeed/jobs', params: { keyword: 'data entry', location: 'India', country: 'IN', maxItems: 3 } },
      ];
    case 'play':
      return APPS.map(([k, pkg]) => ({ name: `play__${k}`, api: 'google/play/reviews', params: { inputs: pkg, maxResults: 100, country: 'IN', language: 'en' }, meta: { appKey: k, packageId: pkg } }));
    case 'maps_places':
      return MAPS_CATEGORIES.map(([k, q]) => ({ name: `maps_places__${k}`, api: 'google-maps/places', params: { keywords: q, location: 'Mumbai, India', maxResults: 3 }, meta: { category: k, query: q } }));
    case 'maps_reviews':
      return mapsReviewJobs();
    case 'indeed':
      return INDEED_KEYWORDS.map((kw) => ({ name: `indeed__${slug(kw)}`, api: 'indeed/jobs', params: { keyword: kw, location: 'India', country: 'IN', maxItems: 25 }, meta: { keyword: kw } }));
    case 'upwork':
      return UPWORK_QUERIES.map((q) => ({ name: `upwork__${slug(q)}`, api: 'upwork/jobs', params: { inputs: q, limit: 8, sortBy: 'newest' }, meta: { query: q } }));
    case 'internshala':
      return INTERNSHALA_QUERIES.map((q) => ({ name: `internshala__${slug(q)}`, api: 'internshala/jobs', params: { query: q, maxResults: 10 }, meta: { query: q } }));
    case 'reddit':
      return REDDIT_QUERIES.map((q) => ({ name: `reddit__${slug(q)}`, api: 'reddit/posts', params: { keyword: q, maxResults: 6, sortBy: 'relevance' }, meta: { query: q } }));
    case 'news':
      return NEWS_QUERIES.map((q) => ({ name: `news__${slug(q)}`, api: 'google/news', params: { query: q, maxResults: 6, region_language: 'IN:en', timeframe: '1y' }, meta: { query: q } }));
    case 'twitter':
      return TWITTER_QUERIES.map((q) => ({ name: `twitter__${slug(q)}`, api: 'twitter/tweets', params: { query: q, maxResults: 15 }, meta: { query: q } }));
    case 'trends':
      return [{ name: 'trends__india', api: 'google-trends/trends', params: { queries: TREND_KEYWORDS, country: 'IN', timeRange: 'today 12-m' }, meta: { keywords: TREND_KEYWORDS } }];
    case 'extra':
      return [
        { name: 'news__health-insurance-claim-rejected-india', api: 'google/news', params: { query: 'health insurance claim rejected India', maxResults: 6, region_language: 'IN:en', timeframe: '1y' }, meta: { query: 'health insurance claim rejected India' } },
        { name: 'news__ev-charging-india', api: 'google/news', params: { query: 'EV charging station India apartments', maxResults: 6, region_language: 'IN:en', timeframe: '1y' }, meta: { query: 'EV charging India' } },
        { name: 'trends__india', api: 'google-trends/trends', params: { queries: ['UPI fraud', 'health insurance claim', 'unpaid internship', 'old age home', 'tiffin service'], country: 'IN', timeRange: 'today 12-m' }, meta: { keywords: ['UPI fraud', 'health insurance claim', 'unpaid internship', 'old age home', 'tiffin service'] } },
      ];
    default:
      return null;
  }
}

// ---------------- runner ----------------
const group = process.argv[2];
const conc = Number(process.argv[3] || 4);
const FORCE = process.env.FORCE === '1';
if (!group) {
  console.log('groups: micro play maps_places maps_reviews indeed upwork internshala reddit news twitter trends');
  process.exit(0);
}
const jobs = jobsFor(group);
if (!jobs) { console.log('unknown group', group); process.exit(1); }

let done = 0, skipped = 0, failed = 0, spent = 0;
const t0 = Date.now();

async function runOne(job) {
  const outFile = path.join(RAW, job.name + '.json');
  if (!FORCE && fs.existsSync(outFile)) {
    try {
      const prev = JSON.parse(fs.readFileSync(outFile, 'utf8'));
      if (Array.isArray(prev.data) && prev.data.length >= 0 && prev.__ok) { skipped++; return; }
    } catch {}
  }
  try {
    const r = await run(job.api, job.params);
    const rows = r.data || [];
    fs.writeFileSync(outFile, JSON.stringify({ __ok: true, api: job.api, params: job.params, meta: job.meta || null, job_id: r.job_id, status: r.status, row_count: r.row_count, returned: rows.length, usd_charged: r.usd_charged, charged: r.charged, notice: r.notice || null, fetchedAt: new Date().toISOString(), data: rows }, null, 2));
    fs.appendFileSync(LEDGER, JSON.stringify({ ts: new Date().toISOString(), api: job.api, params: job.params, job_id: r.job_id, row_count: r.row_count, returned: rows.length, usd_charged: r.usd_charged, charged: r.charged, out: job.name + '.json' }) + '\n');
    const usd = Number(r.usd_charged || 0); spent += usd; done++;
    console.log(`OK   ${job.name} rows=${rows.length} usd=${usd}${r.notice ? ' | ' + String(r.notice).slice(0, 100) : ''}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${job.name}: ${e.message}${e.details ? ' | ' + JSON.stringify(e.details).slice(0, 200) : ''}`);
  }
}

let idx = 0;
async function worker() {
  while (idx < jobs.length) {
    const job = jobs[idx++];
    await runOne(job);
  }
}
console.log(`group=${group} jobs=${jobs.length} concurrency=${conc}`);
await Promise.all(Array.from({ length: Math.min(conc, jobs.length) }, () => worker()));
console.log(`DONE group=${group} ok=${done} skipped=${skipped} failed=${failed} spent=$${spent.toFixed(5)} in ${Math.round((Date.now() - t0) / 1000)}s`);
console.log('BAL', JSON.stringify(await balance()));
