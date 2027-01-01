import fs from 'node:fs';
import path from 'node:path';
import { run, balance } from './mc.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, 'data', 'raw');
const LEDGER = path.join(ROOT, 'data', 'ledger.jsonl');
fs.mkdirSync(RAW, { recursive: true });

const tests = [
  { name: 'smoke_play_irctc', api: 'google/play/reviews', params: { inputs: 'cris.org.in.prs.ima', maxResults: 5, country: 'IN', language: 'en' } },
  { name: 'smoke_indeed_dataentry', api: 'indeed/jobs', params: { keyword: 'data entry', location: 'Mumbai, Maharashtra', country: 'IN', maxItems: 5 } },
  { name: 'smoke_maps_labs', api: 'google-maps/places', params: { keywords: 'diagnostic lab', location: 'Mumbai, India', maxResults: 2 } },
  { name: 'smoke_twitter_irctc', api: 'twitter/tweets', params: { query: 'IRCTC -is:retweet lang:en', maxResults: 5 } },
  { name: 'smoke_reddit_insurance', api: 'reddit/posts', params: { keyword: 'health insurance claim rejected', maxResults: 5, sortBy: 'relevance' } },
  { name: 'smoke_news_insurance', api: 'google/news', params: { query: 'health insurance claim rejected India', maxResults: 5, region_language: 'IN:en', timeframe: '1y' } },
  { name: 'smoke_trends', api: 'google-trends/trends', params: { queries: ['AI resume builder'], country: 'IN' } },
  { name: 'smoke_upwork', api: 'upwork/jobs', params: { inputs: 'whatsapp automation', limit: 5 } },
  { name: 'smoke_internshala', api: 'internshala/jobs', params: { query: 'social media', maxResults: 5 } },
  { name: 'smoke_trustpilot', api: 'trustpilot/reviews', params: { companies: ['paytm.com'], maxResults: 5, stars: [1] } },
  { name: 'smoke_google_search', api: 'google/search', params: { queries: 'UPI fraud complaint India', maxPages: 1 } },
];

for (const t of tests) {
  try {
    const r = await run(t.api, t.params);
    const out = path.join(RAW, t.name + '.json');
    fs.writeFileSync(out, JSON.stringify({ api: t.api, params: t.params, job_id: r.job_id, row_count: r.row_count, usd_charged: r.usd_charged, data: r.data }, null, 2));
    fs.appendFileSync(LEDGER, JSON.stringify({ ts: new Date().toISOString(), api: t.api, params: t.params, job_id: r.job_id, row_count: r.row_count, usd_charged: r.usd_charged, out: t.name + '.json' }) + '\n');
    console.log(`OK ${t.name}: rows=${r.data.length} usd=${r.usd_charged}`);
    if (r.data?.[0]) console.log('   keys: ' + Object.keys(r.data[0]).slice(0, 40).join(', '));
  } catch (e) {
    console.log(`FAIL ${t.name}: ${e.message}`);
    if (e.details) console.log('   details: ' + JSON.stringify(e.details).slice(0, 500));
  }
}
console.log('BAL', JSON.stringify(await balance()));
