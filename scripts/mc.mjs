#!/usr/bin/env node
// Tiny Mindcase API runner with cost ledger.
// Usage:
//   node scripts/mc.mjs balance
//   node scripts/mc.mjs run <apiId> '<params json>' <outName>
//   node scripts/mc.mjs ledger
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(import.meta.dirname, '..');
const API = 'https://api.mindcase.co/v1';
const RAW = path.join(ROOT, 'data', 'raw');
const LEDGER = path.join(ROOT, 'data', 'ledger.jsonl');
fs.mkdirSync(RAW, { recursive: true });

function getKey() {
  const env = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
  const m = env.match(/^MINDCASE_API_KEY=(.+)$/m);
  if (!m) throw new Error('MINDCASE_API_KEY missing in .env');
  return m[1].trim();
}
const KEY = getKey();
const H = { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

async function api(pathname, init = {}) {
  const res = await fetch(`${API}${pathname}`, {
    ...init,
    headers: { ...H, ...(init.headers || {}) },
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  if (!res.ok) {
    const e = json.error || json;
    const err = new Error(`HTTP ${res.status} ${e.code || ''}: ${e.message || text.slice(0, 300)}`);
    err.details = e.details; err.code = e.code; err.status = res.status;
    throw err;
  }
  return json;
}

export async function balance() {
  return api('/balance');
}

export async function run(apiId, params, { idem = true } = {}) {
  const headers = idem ? { 'Idempotency-Key': crypto.randomUUID() } : {};
  let r = await api(`/data/${apiId}/run?wait=true`, {
    method: 'POST', headers, body: JSON.stringify({ params }),
  });
  let polled = false;
  while (r.status === 'running' || r.status === 'queued') {
    polled = true;
    await new Promise((res) => setTimeout(res, 2200));
    r = await api(`/jobs/${r.job_id}/results`);
    if (++r._polls > 180) throw new Error('poll timeout ' + r.job_id);
  }
  if (r.status && !['completed'].includes(r.status)) {
    throw new Error(`job ${r.job_id} ${r.status}: ${r.error || ''}`);
  }
  let rows = r.data || [];
  if (r.truncated && r.job_id) {
    // fetch the rest
    const full = await api(`/jobs/${r.job_id}/results`);
    if (Array.isArray(full.data) && full.data.length > rows.length) rows = full.data;
  }
  return { ...r, data: rows, polled };
}

function log(entry) {
  fs.appendFileSync(LEDGER, JSON.stringify({ ts: new Date().toISOString(), ...entry }) + '\n');
}

const [cmd, a1, a2, a3] = process.argv.slice(2);
const isDirect = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isDirect && cmd === 'balance') {
  console.log(JSON.stringify(await balance()));
} else if (isDirect && cmd === 'ledger') {
  const lines = fs.existsSync(LEDGER) ? fs.readFileSync(LEDGER, 'utf8').trim().split('\n').filter(Boolean) : [];
  let total = 0;
  const byApi = {};
  for (const l of lines) {
    const j = JSON.parse(l);
    const c = Number(j.usd_charged || 0);
    total += c;
    byApi[j.api] = (byApi[j.api] || 0) + c;
  }
  console.log('jobs:', lines.length, 'total usd_charged:', total.toFixed(5));
  console.log(byApi);
} else if (isDirect && cmd === 'run') {
  if (!a1 || !a2 || !a3) { console.error('usage: run <apiId> <paramsJson> <outName>'); process.exit(1); }
  const params = JSON.parse(a2);
  const r = await run(a1, params);
  const outFile = path.join(RAW, a3.endsWith('.json') ? a3 : a3 + '.json');
  fs.writeFileSync(outFile, JSON.stringify({ api: a1, params, job_id: r.job_id, status: r.status, row_count: r.row_count, returned: r.returned, usd_charged: r.usd_charged, charged: r.charged, notice: r.notice, data: r.data }, null, 2));
  log({ api: a1, params, job_id: r.job_id, status: r.status, row_count: r.row_count, usd_charged: r.usd_charged, charged: r.charged, out: path.basename(outFile) });
  console.log(JSON.stringify({ out: path.basename(outFile), status: r.status, row_count: r.row_count, returned: r.data.length, charged: r.charged, usd_charged: r.usd_charged, notice: r.notice || null }));
  if (r.data?.[0]) console.log('KEYS:', Object.keys(r.data[0]).join(', '));
  if (r.data?.[0]) console.log('SAMPLE:', JSON.stringify(r.data[0]).slice(0, 1200));
  const bal = await balance();
  console.log('BALANCE:', JSON.stringify(bal));
} else if (isDirect) {
  console.log('usage: balance | run <apiId> <paramsJson> <outName> | ledger');
}
