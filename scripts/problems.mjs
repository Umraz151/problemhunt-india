#!/usr/bin/env node
// Curates the 20 ProblemHunt problems from harvested evidence and writes public/data/problems.json.
// Evidence quotes/URLs come from data/evidence-index.json (built by shortlist.mjs) and raw files.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, 'data', 'raw');
const OUT = path.join(ROOT, 'public', 'data', 'problems.json');

const indexFile = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'evidence-index.json'), 'utf8'));
const INDEX = indexFile.index;

const readRaw = (name) => JSON.parse(fs.readFileSync(path.join(RAW, name), 'utf8'));
const clean = (s) => String(s ?? '')
  .replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<')
  .replace(/\s+/g, ' ').trim();
const monthYear = (s) => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleString('en-IN', { month: 'short', year: 'numeric' }); };
const trimTo = (s, max = 320) => {
  s = clean(s);
  if (s.length <= max) return s;
  let cut = s.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  if (stop > max * 0.55) cut = cut.slice(0, stop + 1);
  return cut.trim().replace(/[,;:\-–\s]+$/, '') + '…';
};

// Evidence from the shortlist index by ref
function ev(ref) {
  const e = INDEX[ref];
  if (!e) throw new Error('Unknown evidence ref: ' + ref);
  const out = { kind: e.kind, type: e.type, source: e.source, quote: e.quote, meta: e.meta, url: e.url };
  if (e.rating) out.rating = e.rating;
  return out;
}

// Evidence from a raw Twitter/X post
function tweet(file, tweetId) {
  const r = readRaw(file).data.find((x) => x.tweetId === tweetId);
  if (!r) throw new Error('Tweet not found ' + tweetId);
  const handle = r.author?.handle || r.author?.username || r.author?.name || 'X user';
  return {
    kind: 'social', type: 'Post on X', source: '@' + String(handle).replace(/^@/, ''),
    quote: trimTo(r.tweetText, 330),
    meta: `${monthYear(r.postedDate)} · ${Number(r.likes || 0)} likes`, url: r.tweetUrl, date: String(r.postedDate || '').slice(0, 10),
  };
}

// Extra Indeed job row not in the shortlist
function indeed(file, jobUrl) {
  const r = readRaw(file).data.find((x) => x.jobUrl === jobUrl);
  if (!r) throw new Error('Indeed row not found ' + jobUrl);
  const loc = [r.city, r.state].filter(Boolean).join(', ') || 'India';
  return {
    kind: 'job', type: 'Indeed job post', source: r.companyName || 'Employer',
    quote: trimTo(r.jobDescription || r.jobTitle, 310),
    meta: `${r.jobTitle} · ${loc} · ${r.salaryText || (r.salaryMin ? '₹' + Number(r.salaryMin).toLocaleString('en-IN') + '+' : 'salary not listed')}`,
    url: r.jobUrl, date: String(r.posted || '').slice(0, 10),
  };
}

// Extra Upwork row
function upwork(file, jobUrl) {
  const r = readRaw(file).data.find((x) => x.jobUrl === jobUrl);
  if (!r) throw new Error('Upwork row not found ' + jobUrl);
  const budget = r.fixedBudget ? `$${typeof r.fixedBudget === 'object' ? (r.fixedBudget.amount ?? JSON.stringify(r.fixedBudget)) : r.fixedBudget} fixed`
    : (r.hourlyRateMin ? `$${r.hourlyRateMin}–${r.hourlyRateMax || '?'}/hr` : 'budget open');
  return {
    kind: 'job', type: 'Upwork job post', source: 'Upwork client',
    quote: trimTo(r.jobDescription || r.jobTitle, 300), meta: `${r.jobTitle} · ${budget}`, url: r.jobUrl, date: String(r.posted || '').slice(0, 10),
  };
}

// Google Trends evidence row
function trend(keyword) {
  const r = readRaw('trends__india.json').data.find((x) => x.keyword === keyword);
  if (!r) throw new Error('Trend not found ' + keyword);
  const rq = r.relatedQueries || {};
  const top = (rq.top || []).slice(0, 4).map((x) => `${x.query} (${x.value})`).join(', ');
  return {
    kind: 'news', type: 'Google Trends (India)', source: 'Google Trends',
    quote: `Related searches for "${r.keyword}" in India over 12 months: ${top}.`,
    meta: `Top & rising queries · ${r.geo || 'IN'} · ${r.timeRange || 'today 12-m'}`, url: r.trendsUrl,
  };
}

const TW_HEALTH = 'twitter__health-insurance-claim-rejected-is-retweet-lang-en.json';
const TW_UPI = 'twitter__upi-fraud-is-retweet-lang-en.json';

const problems = [];

// ============================================================
// 1. ONLINE — quick-commerce refunds
// ============================================================
problems.push({
  id: 'quick-commerce-refund-hell',
  title: 'Quick-commerce refund hell: missing items, damaged goods and promo-code jail',
  pitch: 'Zepto, Blinkit, Swiggy and Zomato promise 10-minute delivery — then make refunds nearly impossible. Customers get promo codes instead of money, expired products, swapped brands, and support bots that close chats.',
  sourceType: 'online', category: 'Consumer apps & refunds', scope: 'India (metros & Tier-1)', difficulty: 'Medium', buildTime: '3–4 weeks', heat: 'hot',
  statLine: '95 one-star reviews out of 400 sampled across 4 delivery apps',
  evidenceCount: 400,
  stats: [
    { value: '95 / 400', label: 'newest Play Store reviews we mined across Zepto, Blinkit, Swiggy & Zomato are 1★' },
    { value: '44%', label: "of Zepto's 100 newest reviews are 1★ (avg 3.13★)" },
    { value: '3.59★', label: "Swiggy's average across its 100 newest reviews (29 are 1★)" },
    { value: '₹0', label: 'cash back when support converts a refund into an expiring promo code' },
  ],
  evidence: ['play-zepto-03', 'play-zepto-02', 'play-zepto-05', 'play-blinkit-02', 'play-blinkit-03', 'play-zomato-01', 'play-swiggy-05'].map(ev),
  evidenceLabel: '7 of 400 Play Store reviews mined (Dec 2026)',
  whoSuffers: [
    'Students ordering late-night groceries and meals',
    'Working professionals with no time to chase email support',
    'Families ordering essentials and medicines on 10-minute apps',
    'Small D2C brands whose products get swapped with cheap local substitutes',
  ],
  whyNow: "10-minute delivery is now the default for urban India, but after-sale support is bot-first and email-only. RBI's new refund rules from Jan 1, 2027 put fresh scrutiny on how fast digital platforms return money — creating room for a neutral refund assistant.",
  problem: "Quick-commerce platforms optimise for checkout and delivery speed, not resolution. When an order arrives damaged, expired, missing or substituted, the complaint journey is buried: email-only forms, photo evidence judged in the platform's favour, partial refunds offered as promo codes that expire, and bot support that closes chats. Most claims are under ₹500, so customers give up — which is exactly why the problem persists.",
  gap: "No independent layer logs the complaint the moment it happens with timestamped photos, tells the user what the platform's own policy and consumer law entitle them to, and escalates to a chargeback or consumer forum if the platform stalls. Platforms won't build it; a neutral third party can.",
  build: {
    what: "RefundRakshak: snap a photo of the problem order, auto-file a timed complaint pack against the platform's escalation email, track refund deadlines and escalate to bank chargeback / National Consumer Helpline if ignored. Add a community 'worst offenders' board.",
    features: [
      'Photo + order screenshot → auto-drafted complaint with order ID, amount and policy clause',
      'One-tap reminders and deadline tracker for refund SLA',
      'Escalation templates: platform grievance officer, bank chargeback, National Consumer Helpline, consumer forum',
      'Shared complaint log per user; export as PDF evidence pack',
      'Optional ₹49 done-for-you escalation tier',
    ],
    stack: ['WhatsApp bot / PWA', 'LLM for drafting & policy lookup', 'Supabase/Firebase', 'Razorpay', 'Image OCR + EXIF timestamp'],
    monetization: [
      'Success fee — flat ₹49–99 per escalated refund',
      'Subscription — ₹99/month family plan for refund tracking',
      'White-label — refund-assist widget for consumer-rights brands & fintechs',
      'Data reports — quarterly dark-pattern report licensed to journalists/regulators',
    ],
    validation: [
      'Post 5 real refund-complaint workflows on X/Reddit and count DM requests for help',
      'Manually run 20 complaints end-to-end; track recovery rate and hours saved',
      'Ask 10 users who complained publicly on X/Play Store what they would pay',
    ],
  },
  personas: ['student', 'professional', 'founder', 'anyone'],
  skills: ['code', 'ai', 'ops', 'growth'],
  tags: ['Quick commerce', 'Refunds', 'Consumer rights', 'WhatsApp bot'],
  professions: ['Working professionals', 'Students', 'Families', 'Small D2C brands'],
  interests: ['consumer-apps', 'refunds', 'quick-commerce', 'ai'],
  searchTerms: ['zepto refund', 'blinkit expired product', 'swiggy refund not received', 'zomato missing item', 'promo code refund'],
});

// ============================================================
// 2. ONLINE — cab fare / cancellation roulette
// ============================================================
problems.push({
  id: 'cab-fare-cancellation-roulette',
  title: 'Cab fare roulette: fake cancellations, cash demands and ghost support',
  pitch: "Ola and Rapido drivers quote one fare in the app and demand another in person — or cancel late at night and leave riders stranded while support ghosts them. Riders even pay cancellation fees for rides that never arrive.",
  sourceType: 'online', category: 'Consumer apps & refunds', scope: 'India (metros & Tier-1)', difficulty: 'Medium', buildTime: '3–4 weeks', heat: 'hot',
  statLine: '75 one-star reviews across 200 Ola & Rapido reviews sampled',
  evidenceCount: 200,
  stats: [
    { value: '58%', label: "of Ola's 100 newest Play reviews are 1★" },
    { value: '2.58★', label: "Ola's average across its 100 newest reviews" },
    { value: '17%', label: "of Rapido's 100 newest reviews are 1★" },
    { value: '6–8 cabs', label: 'cancelled in a row on one family at a railway station at 10:30 PM, per a Rapido review' },
  ],
  evidence: ['play-ola-02', 'play-ola-01', 'play-ola-04', 'play-ola-05', 'play-rapido-03', 'play-rapido-05', 'play-rapido-02'].map(ev),
  evidenceLabel: '7 of 200 Play Store reviews mined (Dec 2026)',
  whoSuffers: [
    'Late-night commuters, especially women',
    'Daily wage workers and students dependent on autos/bikes',
    'Airport and railway passengers on tight schedules',
    'Riders charged cancellation fees for driver-side failures',
  ],
  whyNow: "Ola's app rating has slid to 2.58★ territory while Rapido's honeymoon phase is ending with safety and cancellation complaints. Aggregators keep adding fare types (postpaid, passes) but support remains bot-first — leaving rider trust up for grabs.",
  problem: "Ride-hailing apps show an upfront fare, then drivers demand extra cash (return fare, commission, 'AC charges') or cancel at the last moment; when riders complain there is no human, no fare lock, and cancellation fees are auto-charged. Some riders report unverified drivers and parcels held hostage for extra money.",
  gap: "No neutral fare receipt + grievance layer records what the app quoted vs what was demanded, auto-generates a cancellation-fee dispute, warns riders about cancellation-prone routes/times, and gives daily commuters a fixed-fare regular-driver alternative.",
  build: {
    what: "FareLock: records the booking screen, verifies the vehicle number at pickup, and if the driver demands extra cash or cancels, one-tap files a dispute for the cancellation fee and posts an anonymised route report. Add a regular-driver 'monthly pass' mini-app for daily commuters.",
    features: [
      "One-tap 'driver asked extra cash' evidence logger (trip ID, quoted fare, demanded amount)",
      'Auto-draft complaint to Ola/Rapido support + consumer forum template',
      'SOS + live share at pickup; vehicle-number mismatch alert',
      'Community cancellation heat-map by route and time',
      'Monthly commute passes with vetted drivers at fixed fares (optional B2B)',
    ],
    stack: ['PWA / native wrapper', 'WhatsApp escalation', 'Mapbox/Google Maps', 'Firebase + LLM templates', 'Razorpay UPI autopay'],
    monetization: [
      'Success fee — ₹49 per dispute pack when the cancellation fee is refunded',
      'Commute pass take rate — 10–15% on monthly fixed-fare passes',
      'B2B — night-shift transport safety dashboard for companies',
      'Insurance partnerships — ride-safety cover',
    ],
    validation: [
      'Manually file 10 cancellation-fee disputes and measure success rate',
      'Run a WhatsApp group of 30 night-shift workers for 2 weeks to test the fare logger',
      'Interview 5 Rapido/Ola drivers about what would make them accept fixed-fare monthly trips',
    ],
  },
  personas: ['student', 'professional', 'founder', 'anyone'],
  skills: ['code', 'ai', 'ops', 'growth'],
  tags: ['Ride-hailing', 'Fare disputes', 'Safety', 'Consumer rights'],
  professions: ['Commuting professionals', 'Students', 'Night-shift workers', 'Women riders'],
  interests: ['ride-hailing', 'consumer-apps', 'safety', 'grievance'],
  searchTerms: ['ola extra fare', 'rapido driver refused', 'ola cancellation fee refund', 'ola postpaid problem'],
});

// ============================================================
// 3. ONLINE — IRCTC Tatkal
// ============================================================
problems.push({
  id: 'irctc-tatkal-race',
  title: 'Tatkal is a lottery rigged for agents — and honest passengers lose every morning',
  pitch: "At 10:00 and 11:00 AM, IRCTC's servers freeze with 'high load' while agents and scripts grab Tatkal seats. Normal passengers refresh for 30 minutes — and some lose money after failed payments.",
  sourceType: 'online', category: 'Travel & tickets', scope: 'India (all-India rail)', difficulty: 'Easy', buildTime: '2–3 weeks', heat: 'hot',
  statLine: '37 of 100 newest IRCTC reviews are 1★ — almost all about Tatkal',
  evidenceCount: 100,
  stats: [
    { value: '37%', label: "of IRCTC's 100 newest Play reviews are 1★" },
    { value: '3.30★', label: 'average across the 100 newest IRCTC reviews (Dec 2026)' },
    { value: '10:00 AM', label: "'Heavy Load', freezes and logouts reported daily at Tatkal time" },
    { value: '10 days', label: "one reviewer's losing streak trying to book a Tatkal ticket" },
  ],
  evidence: ['play-irctc-01', 'play-irctc-02', 'play-irctc-03', 'play-irctc-04', 'play-irctc-05'].map(ev),
  evidenceLabel: '5 of 100 Play Store reviews mined (Dec 2026)',
  whoSuffers: [
    'Migrant workers and families travelling home for festivals',
    'Students returning from college',
    'Patients and attendants needing last-minute travel',
    'Small-business owners on day trips',
  ],
  whyNow: "Tatkal demand spikes every festival season while IRCTC keeps adding convenience fees and its server still crashes at peak minutes. Reviews openly allege agents corner inventory with scripts — yet there is no fair, transparent preparation tool for individuals.",
  problem: "Tatkal booking is a fixed-time, high-contention race. Ordinary users face OTP delays, repeated logouts, 'heavy load' errors and payment failures on one overloaded portal, while organised agents with scripts and multiple identities corner inventory. There is no way for a normal traveller to pre-fill every detail, systematically try alternate stations/classes, or know whether a 'failed' payment will be refunded.",
  gap: "A legal 'Tatkal coach' that removes every second of human latency before 10:00 AM — master passenger data, availability intel, alternate trains/boards, exact time-synced reminders, and an instant fallback plan (split tickets, cancellation queue, bus/flight compare). The gap is preparation and decision speed, not another booking bot.",
  build: {
    what: "Tatkal War Room: save passenger profiles and travel plans once; at 09:58 it walks you to the booking page with every detail ready, shows a live alternate plan (next trains, split tickets, boarding-station swaps) and tracks refunds for failed payments.",
    features: [
      'Pre-filled passenger & journey master copied to clipboard (no credential storage)',
      'Tatkal countdown + checklist that opens the booking flow at the right moment',
      'Alternate-train, alternate-class and split-ticket plan generator',
      'Failed-payment refund tracker with complaint templates',
      'Community win/loss log showing which trains and classes are actually gettable',
    ],
    stack: ['PWA', 'Firebase', 'Serverless cron for alerts', 'Rail data APIs', 'WhatsApp notifications'],
    monetization: [
      'Freemium — free core, ₹49/month Tatkal Pro for unlimited plans & alerts',
      'Per-plan fee — ₹29 per festival travel plan',
      'Affiliates — hotels, buses and cabs for fallback journeys',
      'B2B — white-label for travel agencies',
    ],
    validation: [
      "Run a free WhatsApp 'Tatkal plan' service for 50 users across two booking windows and measure engagement",
      "Survey 30 rail travellers on what they'd pay for a prep tool",
      'Check IRCTC API/ToS limits with a lawyer or forum before shipping any auto-fill',
    ],
  },
  personas: ['student', 'jobseeker', 'professional', 'freelancer'],
  skills: ['code', 'ops', 'content', 'growth'],
  tags: ['IRCTC', 'Tatkal', 'Travel', 'Railway'],
  professions: ['Migrant workers', 'Students', 'Families', 'Small-business owners'],
  interests: ['travel', 'railways', 'ticketing', 'consumer-apps'],
  searchTerms: ['irctc tatkal', 'tatkal booking failed', 'irctc server down', 'tatkal agent', 'irctc refund failed payment'],
});

// ============================================================
// 4. ONLINE — Practo appointments
// ============================================================
problems.push({
  id: 'healthcare-appointment-ghosting',
  title: 'Booked a doctor, met an empty clinic: healthcare appointment ghosting',
  pitch: "Patients book Practo appointments and arrive to find the doctor unavailable, the address wrong, or money deducted three times with no refund. Chat support doesn't respond and a clinic visit becomes a wasted day.",
  sourceType: 'online', category: 'Health & care', scope: 'India (metros & Tier-1)', difficulty: 'Medium', buildTime: '3–4 weeks', heat: 'rising',
  statLine: '51 of 100 newest Practo reviews are 1★',
  evidenceCount: 100,
  stats: [
    { value: '51%', label: "of Practo's 100 newest Play reviews are 1★" },
    { value: '2.78★', label: "Practo's average across its 100 newest reviews" },
    { value: '3×', label: 'money deducted in one review with no consultation ever happening' },
    { value: '4 of 4', label: "appointments had some issue, per one reviewer's streak" },
  ],
  evidence: ['play-practo-01', 'play-practo-02', 'play-practo-03', 'play-practo-04', 'play-practo-05'].map(ev),
  evidenceLabel: '5 of 100 Play Store reviews mined (Nov–Dec 2026)',
  whoSuffers: [
    'Patients travelling across cities for specialists',
    "Parents managing children's doctor visits",
    'Elderly patients relying on clinic addresses',
    'Diagnostic test patients awaiting home collection',
  ],
  whyNow: 'Online doctor discovery moved to apps, but clinic timings, doctor availability and test-collection slots still run on phone calls and WhatsApp. AI voice agents are now cheap enough to confirm appointments in real time — and patients are angry enough to switch.',
  problem: "Aggregators list doctors and labs but don't own the last mile: whether the doctor is actually sitting in the clinic, whether the test-collection slot is confirmed, whether a refund has been initiated. When things go wrong, support is a chatbot on the same app that failed.",
  gap: 'A neutral appointment verification and recovery layer: automated confirmation calls to the clinic 2 hours before the visit, live status on the patient\'s WhatsApp, and an instant refund/rebook flow if the clinic is closed. Clinics also lose money on no-shows — they will co-operate.',
  build: {
    what: 'Appointment Guard: an AI appointment-confirmer for patients and clinics — WhatsApp reminders, voice-call confirmation to the clinic, live queue status, and auto-refund complaint drafts to Practo or the lab when a confirmed booking fails.',
    features: [
      'Upload booking screenshot → auto-confirm by phone/WhatsApp with the clinic',
      "Reminder with clinic location, doctor's actual timings and an 'is doctor available?' check",
      'No-show recovery: one-tap refund request + rebooking with nearby verified slots',
      'Patient record vault: prescriptions, reports and receipts in one timeline',
      'Clinic-side dashboard to confirm or reschedule appointments in one tap',
    ],
    stack: ['WhatsApp Business API', 'AI voice agent (Twilio/Exotel + LLM)', 'Firebase', 'Practo/lab booking links', 'Razorpay'],
    monetization: [
      'Per verified appointment — ₹29–49 patient-side',
      'Clinic SaaS — ₹999/month to cut no-shows',
      'Diagnostics referral commission',
      'Corporate health-plan bundles',
    ],
    validation: [
      "Call 20 Mumbai clinics listed on Practo to see if they'd pay for a confirmation agent",
      'Run a WhatsApp concierge for 15 patients and track no-shows avoided',
      'Count how many Practo listings still have wrong numbers or timings',
    ],
  },
  personas: ['anyone', 'student', 'professional', 'founder'],
  skills: ['ops', 'ai', 'code', 'growth'],
  tags: ['Healthcare', 'Appointments', 'Practo', 'Voice AI'],
  professions: ['Patients', 'Working professionals', 'Parents', 'Senior citizens'],
  interests: ['health', 'appointments', 'ai', 'consumer-apps'],
  searchTerms: ['practo appointment doctor not available', 'practo refund', 'doctor not available clinic', 'practo lab test pickup'],
});

// ============================================================
// 5. ONLINE — MakeMyTrip prepaid hotel / refund trap
// ============================================================
problems.push({
  id: 'prepaid-hotel-refund-trap',
  title: 'Prepaid hotels that vanish and refunds stuck behind bots',
  pitch: "MakeMyTrip confirms a prepaid hotel booking, then the hotel is closed, overbooked or denies check-in. Refunds take weeks, customer care drops calls, and the AI bot just repeats old dates.",
  sourceType: 'online', category: 'Travel & tickets', scope: 'India (domestic travel)', difficulty: 'Medium', buildTime: '3–4 weeks', heat: 'rising',
  statLine: '52 of 100 newest MakeMyTrip reviews are 1★',
  evidenceCount: 100,
  stats: [
    { value: '52%', label: "of MakeMyTrip's 100 newest Play reviews are 1★" },
    { value: '2.70★', label: 'average across the 100 newest MakeMyTrip reviews' },
    { value: '2 hrs', label: "wasted at a closed Haridwar hotel that had a 'confirmed' booking" },
    { value: '3 tickets', label: 'also left stranded at pickup in another review' },
  ],
  evidence: ['play-makemytrip-03', 'play-makemytrip-04', 'play-makemytrip-05', 'play-makemytrip-02', 'play-makemytrip-01'].map(ev),
  evidenceLabel: '5 of 100 Play Store reviews mined (Dec 2026)',
  whoSuffers: [
    'Pilgrims and families on budget trips to Ayodhya, Haridwar, Shirdi',
    'Travellers with non-refundable prepaid bookings',
    'First-time flyers chasing refunds of platform fees',
    'Small travel agents',
  ],
  whyNow: "Domestic travel is booming and prepaid OTA bookings dominate, yet OTA support has been cut to AI bots. A single bad check-in at a religious-tourism destination can cost a family an entire trip — and platforms face growing consumer-court heat.",
  problem: "OTAs collect money instantly and issue a 'confirmation', but don't verify the property actually accepts the guest. Refund flows are opaque, platform fees are hard to claim back, and AI support stalls by quoting new dates.",
  gap: 'A pre-check-in verification and refund recovery service: automated call to the hotel 24–48 hours before arrival, a rebooking guarantee if denied, and a structured refund evidence pack (confirmation, denial proof, calls, amounts) sent to the OTA grievance officer, bank chargeback and consumer forum.',
  build: {
    what: "'CheckIn Guarantee' — trip protection that verifies your hotel a day before arrival, auto-rebooks you nearby at the OTA's cost if denied, and runs refund escalation on autopilot with a shareable evidence pack.",
    features: [
      'Forward booking confirmation → we call/WhatsApp the hotel to confirm check-in',
      'Risk score for each property from recent denial reports',
      'Instant nearby rebooking + complaint pack if denial happens',
      'Refund deadline tracker with automated escalation to OTA grievance officer / chargeback / consumer forum',
      'Trip journal of all evidence for consumer court',
    ],
    stack: ['WhatsApp + AI voice calls', 'Supabase/Firebase', 'Razorpay', 'Maps & hotel APIs', 'PDF evidence generator'],
    monetization: [
      'Per protected booking — ₹99–199',
      'Rebooking commission — 10–15%',
      'Success fee on recovered refunds',
      'Affiliate with hotels and homestays',
    ],
    validation: [
      'Manually verify 100 OTA hotel bookings across 3 cities and count denials',
      'Offer free protection to 20 travellers in a pilgrimage group and measure conversion',
      "Ask 10 public reviewers if they'd pay ₹149 upfront for a check-in guarantee",
    ],
  },
  personas: ['anyone', 'professional', 'founder', 'student'],
  skills: ['ops', 'ai', 'code', 'growth'],
  tags: ['Travel', 'Hotels', 'Refunds', 'MakeMyTrip'],
  professions: ['Families', 'Pilgrims', 'Travellers', 'Working professionals'],
  interests: ['travel', 'refunds', 'consumer-apps', 'ai'],
  searchTerms: ['makemytrip hotel booking cancelled', 'makemytrip refund not received', 'makemytrip hotel closed', 'booking denied hotel'],
});

// ============================================================
// 6. OFFLINE — PG / hostel deposit fraud
// ============================================================
problems.push({
  id: 'pg-deposit-fraud',
  title: 'PG hunting is a trap: fake photos, stolen deposits and forced 5★ reviews',
  pitch: "Students and young workers booking a PG arrive to find a different room than the photos, are pushed to pay advances before visiting, and lose their deposit on exit. The same PG that forces 5★ reviews sits at 4.7★ on Google.",
  sourceType: 'offline', category: 'Housing & societies', scope: 'Mumbai (also Pune, Bengaluru)', difficulty: 'Medium', buildTime: '4–6 weeks', heat: 'hot',
  statLine: '18 of 26 low-ranked PG reviews in Mumbai were 1–2★',
  evidenceCount: 26,
  stats: [
    { value: '4.7★', label: "Google rating of Lucky Beds PG (218 reviews) — even as its lowest-ranked reviews allege deposit fraud and fake photos" },
    { value: '18 / 26', label: 'low-ranked PG reviews we pulled for 3 Mumbai PGs were 1–2★' },
    { value: '5★', label: "reviews staff demanded from guests 'in front of them'" },
    { value: '₹0', label: 'returned when one reviewer paid an advance without seeing the room' },
  ],
  evidence: ['maps-pg-hostel-3-1', 'maps-pg-hostel-3-2', 'maps-pg-hostel-3-4', 'maps-pg-hostel-3-3', 'maps-pg-hostel-2-1', 'maps-pg-hostel-2-3'].map(ev),
  evidenceLabel: 'Lowest-ranked Google Maps reviews for 3 PG/hostels in Mumbai',
  evidenceNote: 'Lowest-ranked Google Maps reviews for 3 Mumbai PG/hostels (Maps API, Dec 2026). Quotes are real user posts, lightly trimmed. Click any link to verify.',
  whoSuffers: [
    'Students moving to Mumbai, Pune or Bengaluru for college or first jobs',
    'Women looking for safe PG accommodation',
    'Parents paying deposits from another city',
    'Fresh graduates taking up internships',
  ],
  whyNow: "India's student-migration and IT-hub churn keeps PG demand high, and Google Maps ratings are gamed with forced 5★ reviews. PG aggregators remain classifieds with zero verification of who holds the deposit.",
  problem: "PG discovery runs on Google Maps, brokers and WhatsApp. Photos are stale or fake, owners demand booking money before a visit, deposits vanish at exit, and trust badges (Google stars) are inflated by reviews collected coercively at check-in. A student in a new city has no way to verify a room before paying.",
  gap: "A deposit-safe PG marketplace built on verified video walkthroughs, tenant-protected deposits (released only after move-in), standard rent agreements, and 'verified stay' reviews collected only from tenants who actually lived there. Nobody owns the trust layer for PG deposits.",
  build: {
    what: 'PGVerify: verified PG listings with geo-tagged video tours and escrow-held deposits, plus a deposit-receipt agreement generator and an exit checklist that makes deductions transparent.',
    features: [
      'Geo-tagged video walkthrough checked by a local verifier',
      'Deposit held in escrow / paid per-month until move-in is confirmed',
      'Standard 11-month rent agreement & inventory checklist (e-sign)',
      'Reviews only from verified tenants after exit',
      'Dispute pack with photos and agreement if the owner refuses the deposit',
    ],
    stack: ['Next.js PWA', 'Razorpay escrow / Cashfree', 'WhatsApp', 'Firebase', 'Local verifier ops network'],
    monetization: [
      'Deposit protection fee — 10–15% or ₹299 per booking',
      'Featured listings for verified PG owners',
      'Rental agreement + e-stamp services',
      'Partnerships with colleges and edtech relocation',
    ],
    validation: [
      'Do 20 in-person PG audits in Andheri/Kharghar and post video tours',
      'List on student WhatsApp groups and measure deposit-safe bookings',
      "Talk to 5 PG owners to check if they'll accept escrow or a verified badge",
    ],
  },
  personas: ['student', 'jobseeker', 'professional', 'founder', 'anyone'],
  skills: ['ops', 'growth', 'code', 'content'],
  tags: ['PG', 'Hostel', 'Deposit fraud', 'Verification'],
  professions: ['Students', 'Fresh graduates', 'Young professionals', 'Parents'],
  interests: ['housing', 'pg', 'deposits', 'local-services'],
  searchTerms: ['pg deposit not refunded', 'pg fraud mumbai', 'pg fake photos', 'pg advance not returned'],
});

// ============================================================
// 7. OFFLINE — car repair overcharging
// ============================================================
problems.push({
  id: 'car-repair-overcharging',
  title: "Mechanic roulette: a ₹1,200 sensor billed at ₹5,200 — plus challans on your car",
  pitch: "Car and bike owners walk into a garage with a verbal quote and leave with a bill 3× higher, parts 'replaced' without proof, or challans the garage racked up on their vehicle. There's no price benchmark, no photo proof, no accountability.",
  sourceType: 'offline', category: 'Local services', scope: 'Mumbai (and every Indian city)', difficulty: 'Medium', buildTime: '3–5 weeks', heat: 'rising',
  statLine: '14 of 24 low-ranked garage reviews we pulled were 1★',
  evidenceCount: 24,
  stats: [
    { value: '₹5,200', label: 'billed for a front brake sensor whose market price is ₹1,200–1,500' },
    { value: '₹8,000', label: 'challans traced back to a car left with a garage' },
    { value: '₹10,000', label: 'final bill for a service where the owner supplied oil and filters' },
    { value: '14 / 24', label: 'low-ranked reviews across 2 Mumbai garages were 1★' },
  ],
  evidence: ['maps-car-repair-3-4', 'maps-car-repair-3-1', 'maps-car-repair-3-3', 'maps-car-repair-1-2', 'maps-car-repair-1-3', 'maps-car-repair-3-5'].map(ev),
  evidenceLabel: 'Lowest-ranked Google Maps reviews for 2 Mumbai garages',
  evidenceNote: 'Lowest-ranked Google Maps reviews for 2 Mumbai garages (Maps API, Dec 2026). Quotes are real user posts, lightly trimmed. Click any link to verify.',
  whoSuffers: [
    'Used-car owners outside warranty',
    'Two-wheeler commuters and delivery riders',
    'Women car owners who feel overcharged or talked down to',
    'NRIs and senior citizens leaving cars at garages',
  ],
  whyNow: "India's car population and average vehicle age are both rising, while authorised service centres stay expensive and trusted independent garages remain invisible. OBD scanners and parts-price catalogues are now cheap enough to put a quote sanity-check in every owner's pocket.",
  problem: "Independent garages operate on opaque verbal quotes. Owners can't benchmark part prices, can't prove what work was actually done, and often discover challans or joyrides later. Reviews surface horror stories (₹5,200 for a ₹1,200 sensor) only after the damage is done.",
  gap: "A quote-checking and service-recording layer: upload the garage's quote or bill, get a market price range for parts and labour, require before/after photos and return of old parts, and keep vehicle documents and challan alerts in one place. Independent garages can use it to stand out as transparent.",
  build: {
    what: 'FixFair: an app that checks any repair quote against market prices, records a photo/video handover checklist, tracks challans on your car, and connects you to verified transparent garages that give digital invoices and return old parts.',
    features: [
      'Upload quote/bill (photo or PDF) → itemised price benchmark',
      'Handover checklist with odometer reading, fuel level and existing dents',
      'Challan and insurance expiry alerts',
      'Verified garage directory with transparent pricing and photo-proof jobs',
      'Dispute pack for consumer forum with quote, bill and price comparison',
    ],
    stack: ['PWA', 'LLM document OCR', 'Parts catalogue/price APIs', 'Maps', 'WhatsApp'],
    monetization: [
      'Freemium quote checks; ₹49 per detailed report',
      'Lead fee from verified garages',
      'Parts and insurance affiliate',
      'Fleet subscription for delivery riders and small fleets',
    ],
    validation: [
      'Collect 25 real garage quotes in one city via friends/family and build a price index',
      'Sign up 5 garages willing to give photo-proof jobs',
      'Post price-overcharge comparisons on X/LinkedIn and measure shares',
    ],
  },
  personas: ['anyone', 'professional', 'founder', 'smallbiz'],
  skills: ['ops', 'ai', 'code', 'content'],
  tags: ['Car repair', 'Local services', 'Pricing', 'Consumer rights'],
  professions: ['Car owners', 'Two-wheeler riders', 'Delivery riders', 'NRIs'],
  interests: ['local-services', 'vehicles', 'pricing', 'consumer-rights'],
  searchTerms: ['garage overcharging', 'car service bill high', 'brake sensor price', 'garage challan', 'car repair price check'],
});

// ============================================================
// 8. OFFLINE — diagnostic lab report chaos
// ============================================================
problems.push({
  id: 'diagnostic-lab-report-chaos',
  title: 'Sample collected, report missing: diagnostics labs run on trust — and break it',
  pitch: "Patients book blood tests, get the wrong test or double billing, and wait weeks for reports. Google Maps says the lab is at one address; the centre says it's only a collection point.",
  sourceType: 'offline', category: 'Health & care', scope: 'Mumbai (and Tier-1/2 cities)', difficulty: 'Medium', buildTime: '3–4 weeks', heat: 'rising',
  statLine: '13 of 36 low-ranked diagnostics-lab reviews were 1–2★',
  evidenceCount: 36,
  stats: [
    { value: '13 / 36', label: 'low-ranked reviews we read for 3 Mumbai diagnostic labs were 1★' },
    { value: 'Wrong test', label: "billed and performed — refund refused, per a review of Agilus' online booking" },
    { value: 'No report', label: 'weeks after a histopathology sample submitted in July, per an August review' },
    { value: '4.9★', label: 'Google rating of the Dadar lab (2,546 reviews) despite these complaints' },
  ],
  evidence: ['maps-diagnostic-lab-3-4', 'maps-diagnostic-lab-3-2', 'maps-diagnostic-lab-3-3', 'play-practo-03', 'play-practo-05'].map(ev),
  evidenceLabel: 'Low-ranked Google Maps reviews (3 Mumbai labs) + Practo lab-test reviews',
  evidenceNote: 'Lowest-ranked Google Maps reviews for 3 Mumbai diagnostic labs plus Practo Play Store reviews mentioning lab tests (Dec 2026). Quotes are real user posts, lightly trimmed.',
  whoSuffers: [
    'Patients needing urgent test results for treatment',
    "Parents managing children's tests",
    'Patients in Tier-2/3 towns with only collection centres',
    'Doctors chasing reports for diagnosis',
  ],
  whyNow: 'Home-collection diagnostics are booming, but the last mile is people on phones. A new crop of lab chains has made patients more aware — and quick to complain about fake collection-centre addresses, wrong tests and missing reports.',
  problem: "Diagnostics chains list collection points as full labs, confirm bookings that aren't actually confirmed, perform wrong tests, and fail to send reports on time. Patients chase call centres with no escalation, and refunds for wrong tests are refused.",
  gap: 'A patient-side test tracker: every booking gets a confirmation, a verified collection-centre location, a WhatsApp status flow (sample collected → received at lab → report ready) with a deadline, and auto-escalation when the lab misses it.',
  build: {
    what: "LabTrack: book or upload a lab booking, verify the lab's actual address and service capability, track the sample-to-report journey on WhatsApp, and automatically escalate missed reports or wrong tests with a refund demand pack.",
    features: [
      'Verified lab/collection-centre registry with geo-photos',
      'Booking confirmation check + reminder to the lab',
      'Sample-to-report tracker with expected-time countdown',
      'Auto complaint/refund pack if the report is late or the wrong test is billed',
      'Vaccination and health-checkup reminders',
    ],
    stack: ['WhatsApp API', 'Supabase', 'Maps', 'LLM for report parsing', 'Razorpay'],
    monetization: [
      'Per tracked booking — ₹19–49',
      'Lead commission from partner labs',
      'Family plan subscription — ₹99/month',
      'B2B — hospital/employer health-checkup logistics',
    ],
    validation: [
      'Call 30 listed labs in Mumbai and check if address and test availability match listings',
      'Offer free tracking to 20 people on health forums',
      'Pitch to 3 local labs for partnership',
    ],
  },
  personas: ['anyone', 'professional', 'student', 'founder'],
  skills: ['ops', 'ai', 'code', 'growth'],
  tags: ['Diagnostics', 'Labs', 'Health records', 'Refunds'],
  professions: ['Patients', 'Parents', 'Senior citizens', 'Working professionals'],
  interests: ['health', 'diagnostics', 'consumer-apps', 'ai'],
  searchTerms: ['lab report not received', 'wrong blood test', 'agilus diagnostics complaint', 'practo lab test refund', 'home collection report delay'],
});

// ============================================================
// 9. OFFLINE — laundry lost / damaged
// ============================================================
problems.push({
  id: 'laundry-lost-damaged',
  title: '₹10,000 saree lost, clothes back in a month: your neighbourhood laundry has zero accountability',
  pitch: "A dry cleaner promises Sunday delivery, returns a shirt a month late or not at all, gives back a jacket with the same stains, and 'loses' a saree worth ₹10,000. No receipt, no insurance, no recourse.",
  sourceType: 'offline', category: 'Local services', scope: 'Mumbai (and all metros)', difficulty: 'Medium', buildTime: '4–6 weeks', heat: 'steady',
  statLine: '12 of 36 low-ranked laundry reviews were 1–2★',
  evidenceCount: 36,
  stats: [
    { value: '1 month', label: 'late delivery reported in one review, with expensive clothes ruined' },
    { value: '₹10,000', label: 'saree the reviewer says was lost by a Marol dry cleaner' },
    { value: '₹0', label: 'compensation paid for ruined or missing clothes in these reviews' },
    { value: '36', label: 'low-ranked reviews read across 3 Mumbai laundry/dry-clean shops' },
  ],
  evidence: ['maps-laundry-1-5', 'maps-laundry-1-3', 'maps-laundry-1-1', 'maps-laundry-1-2', 'maps-laundry-1-4'].map(ev),
  evidenceLabel: 'Lowest-ranked Google Maps reviews for 3 Mumbai laundry/dry-clean shops',
  evidenceNote: 'Lowest-ranked Google Maps reviews for 3 Mumbai laundry and dry-clean shops (Maps API, Dec 2026). Quotes are real user posts, lightly trimmed.',
  whoSuffers: [
    'Young professionals in rented flats without a washing machine',
    'Families with expensive sarees, lehengas and suits',
    'Hostel students and PG residents',
    'Working couples with no time for ironing or dry-cleaning',
  ],
  whyNow: 'Quick-commerce habits — pickup and delivery at the tap of a button — have reached laundry, but neighbourhood dry cleaners still issue paper slips and lose accountability. A brand that adds photo-proof, insurance and a delivery SLA can charge a premium in every metro locality.',
  problem: "Laundry and dry-cleaning is a trust business run on paper slips. Missing items, late delivery, stains that don't come out, and damaged expensive garments are common; owners refuse compensation and customers have no proof of what was handed over.",
  gap: "A doorstep laundry aggregator (or SaaS for local laundries) with per-item photo tagging at pickup, item-level tracking, delivery SLAs, and a small insurance fund for lost or damaged clothes. Local laundries would buy the software to end 'where is my shirt?' calls.",
  build: {
    what: "WashWorth: a pickup-delivery laundry service with per-item photo tags, WhatsApp order tracking, on-time or 50% off SLA and a built-in garment protection fund — plus a white-label app for local dry cleaners.",
    features: [
      'Pickup agent photographs and tags every item (count, stains, declared value)',
      'WhatsApp status: picked up → in wash → ready → out for delivery',
      'Late/missing/damaged claim flow with automatic compensation',
      'Garment protection add-on (₹10–30 per high-value item)',
      'Local laundry partner app with pickup/delivery route sheet',
    ],
    stack: ['PWA + WhatsApp', 'Supabase', 'Razorpay', 'Cloud image storage', 'Route logistics partner'],
    monetization: [
      'Per-order convenience fee + delivery charge',
      '20–30% commission on premium dry-cleaning',
      'Garment protection add-on',
      'SaaS subscription for local laundries',
    ],
    validation: [
      'Audit 15 laundries in one locality for pricing, turnover and pain points',
      'Get 30 pre-booked customers via an apartment society or WhatsApp group',
      'Run 20 orders manually and measure late/lost/damaged rate',
    ],
  },
  personas: ['professional', 'student', 'founder', 'smallbiz'],
  skills: ['ops', 'code', 'growth', 'content'],
  tags: ['Laundry', 'Local services', 'Aggregator', 'SLA'],
  professions: ['Working professionals', 'Students', 'Families', 'Hostel residents'],
  interests: ['local-services', 'laundry', 'consumer-apps', 'delivery'],
  searchTerms: ['laundry near me', 'dry cleaner lost saree', 'laundry late delivery', 'clothes missing laundry'],
});

// ============================================================
// 10. OFFLINE — gym memberships / fake reviews
// ============================================================
problems.push({
  id: 'gym-membership-gap',
  title: 'Gyms sell annual memberships, then let the AC break for a month — and demand 5★ reviews',
  pitch: "Gyms collect full fees upfront, then neglect equipment, shut down the AC, and pack the floor so you wait for every set. Trainers tell members to post 5★ reviews on the spot, so the internet's rating can't be trusted.",
  sourceType: 'offline', category: 'Local services', scope: 'Mumbai (and all metros)', difficulty: 'Medium', buildTime: '4–6 weeks', heat: 'rising',
  statLine: '26 of 36 low-ranked gym reviews were 1–2★ — one calls the 5★ reviews fake',
  evidenceCount: 36,
  stats: [
    { value: '4.7★', label: "Google rating of one Khar gym whose own reviewers say trainers demand 5★ reviews" },
    { value: '1 month', label: 'air conditioners not working, per one member' },
    { value: '26 / 36', label: 'low-ranked reviews across 3 Mumbai gyms that were 1–2★' },
    { value: '₹0', label: 'refund or pause offered when equipment is rusted or broken, per reviews' },
  ],
  evidence: ['maps-gym-2-2', 'maps-gym-1-2', 'maps-gym-1-5', 'maps-gym-2-3', 'maps-gym-2-1', 'maps-gym-1-3'].map(ev),
  evidenceLabel: 'Lowest-ranked Google Maps reviews for 3 Mumbai gyms',
  evidenceNote: 'Lowest-ranked Google Maps reviews for 3 Mumbai gyms (Maps API, Dec 2026). Quotes are real user posts, lightly trimmed.',
  whoSuffers: [
    'First-time gym-goers',
    'Working professionals paying annual fees',
    'Budget gym members in dense Mumbai localities',
    'People choosing a gym based on Google stars',
  ],
  whyNow: "Gym memberships are prepaid year-long commitments, but Google/JustDial ratings are gamed by coaches collecting reviews on the floor. Flexible pay-per-class models are entering — a trusted 'verified-by-members' rating layer or a flexible membership passes can take the budget segment.",
  problem: 'Fitness discovery depends on inflated ratings. Gyms lock members into annual prepaid plans, then underinvest in maintenance and space; members have no proof of promised amenities, and cancelling is nearly impossible.',
  gap: "Two options: (1) a member-verified gym review and audit platform (reviews with membership proof, amenity checklists, photo proof), or (2) a flexible pay-per-visit/monthly pass for budget gyms that fills their empty hours and lets people leave bad gyms.",
  build: {
    what: 'GymTrust: verified reviews and amenity audits for local gyms, plus a flexible gym pass that lets people work out at verified gyms without an annual contract and pause/cancel with one tap.',
    features: [
      'Reviews only from verified active members (proof via receipt or QR check-in)',
      'Standard amenity audit: AC, ventilation, equipment age, crowd levels, women-friendly facilities',
      'Flexible passes: day pass, monthly pass, pause/resume',
      'Complaint flow with auto-refund or extension if amenities are down',
      'For gyms: member retention dashboard + verified badge',
    ],
    stack: ['Next.js PWA', 'QR check-in', 'Supabase', 'Razorpay', 'WhatsApp'],
    monetization: [
      '15–20% commission on flex passes',
      'Verification fee from gyms',
      '₹99/month GymTrust membership',
      'Corporate wellness tie-ups',
    ],
    validation: [
      'Audit 10 gyms in one locality and seed 100 verified reviews',
      'Sell 25 monthly flex passes from one apartment society',
      "Ask 5 gym owners if they'll pay for a verified badge and retention dashboard",
    ],
  },
  personas: ['student', 'professional', 'founder', 'smallbiz'],
  skills: ['ops', 'content', 'code', 'growth'],
  tags: ['Gyms', 'Fitness', 'Fake reviews', 'Local services'],
  professions: ['Students', 'Working professionals', 'First-time gym-goers', 'Women'],
  interests: ['local-services', 'fitness', 'reviews', 'consumer-apps'],
  searchTerms: ['gym fake reviews', 'gym annual membership refund', 'gym near me', 'gym AC not working'],
});

// ============================================================
// 11. WORK — SMB back-office grind (AI)
// ============================================================
problems.push({
  id: 'smb-backoffice-grind',
  title: '400 openings for ₹10k–20k back-office staff: Indian SMBs still run on copy-paste',
  pitch: "Small businesses across India are hiring data-entry operators, billing assistants and back-office executives at ₹10,000–₹25,000 a month to re-type invoices, update spreadsheets and fill the same fields all day. Expensive, error-prone and a dead end for workers.",
  sourceType: 'work', category: 'Small business ops', scope: 'India (all states)', difficulty: 'Medium', buildTime: '4–6 weeks', heat: 'hot',
  statLine: '400 India job posts mined — 137 asked for back-office processing, 58 for Tally',
  evidenceCount: 400,
  stats: [
    { value: '400', label: 'India job posts mined across 16 back-office and ops keywords (Indeed)' },
    { value: '₹10k–25k', label: 'monthly salary range for data-entry and back-office roles' },
    { value: '137', label: "of 400 job posts asked for 'back office processing' skills" },
    { value: '58', label: 'job posts asked for Tally; 93 for spreadsheets' },
  ],
  evidence: [
    ...['indeed-data-entry-01', 'indeed-data-entry-03', 'indeed-back-office-01', 'indeed-billing-02'].map(ev),
    ev('upwork-excel-vba-03'), ev('upwork-excel-vba-02'), ev('upwork-shopify-store-02'),
  ],
  evidenceLabel: '400 India job posts (Indeed) + 32 Upwork posts mined',
  evidenceNote: 'Indeed job posts (India, Dec 2026) and Upwork job posts mined via Mindcase APIs. Quotes are real post text, lightly trimmed. Click through to verify.',
  whoSuffers: [
    'Kirana distributors, wholesalers and manufacturers',
    'CA/tax practices and travel agencies',
    'Back-office workers stuck in repetitive data entry',
    'Small e-commerce sellers drowning in order and invoice data',
  ],
  whyNow: 'LLMs + OCR can now read an invoice photo, a WhatsApp order or a bank statement and write it straight into Tally/Zoho/Excel. SMBs are already outsourcing this on Upwork for $5–50 per task — a WhatsApp-first vertical AI back-office for Indian SMBs can undercut both freelancers and headcount.',
  problem: "Indian SMBs run daily operations on WhatsApp messages, paper bills and supplier PDFs that get manually re-typed into Tally, Excel or e-commerce panels. They hire low-cost back-office staff to do it, but error rates, delays and attrition remain high.",
  gap: 'A vertical AI back-office that reads invoices, purchase orders, bank statements and WhatsApp orders, extracts the data, and writes it into Tally/Zoho Books/Google Sheets with human review — sold on WhatsApp in Hindi/English. Existing tools are generic OCR or enterprise ERP; nobody owns the ₹2,000–5,000/month SMB tier.',
  build: {
    what: 'BillBhai: forward a photo or PDF of any invoice, bill or order on WhatsApp → it extracts line items, validates GSTIN, and writes them to Tally/Excel/Sheets with one tap. Weekly sales and credit summary for the owner.',
    features: [
      'WhatsApp bot: photo/PDF/voice → structured data',
      'Templates for invoice, purchase bill, bank statement and e-way bill',
      'One-click sync to Tally/Zoho Books/Google Sheets (or CSV export)',
      'Duplicate and GSTIN mismatch alerts',
      'Owner dashboard: payables, receivables, daily sales',
    ],
    stack: ['WhatsApp Cloud API', 'LLM vision + OCR', 'Node.js / Python', 'Tally/Zoho APIs', 'Supabase'],
    monetization: [
      '₹1,999–4,999/month per business (tiered by documents)',
      'Partner with CAs who manage 20–50 clients',
      'Per-document pricing for heavy months',
      "White-label for distributors' ERP resellers",
    ],
    validation: [
      'Onboard 5 local SMBs and process 200 real bills manually with an LLM pipeline',
      "Compare time saved against a ₹15k data-entry operator; ask owners what they'd pay",
      'Pitch a CA firm to resell to 30 of its clients',
    ],
  },
  personas: ['founder', 'smallbiz', 'freelancer', 'jobseeker'],
  skills: ['code', 'ai', 'ops', 'growth'],
  tags: ['SMB', 'AI automation', 'Tally', 'WhatsApp'],
  professions: ['Small business owners', 'Accountants', 'Back-office staff', 'Distributors'],
  interests: ['smb', 'ai', 'automation', 'whatsapp'],
  searchTerms: ['data entry jobs', 'back office executive', 'tally operator', 'invoice automation', 'excel dashboard freelance'],
});

// ============================================================
// 12. WORK — telecalling & WhatsApp lead ops
// ============================================================
problems.push({
  id: 'telecalling-whatsapp-lead-leak',
  title: 'Every SMB is running a call centre on a ₹15k telecaller — and leads still go cold',
  pitch: "Real estate offices, coaching institutes, clinics and immigration consultants are hiring telecallers at ₹5,000–₹35,000/month to chase WhatsApp, call and walk-in enquiries. Leads arrive at 9 PM; follow-up happens at 11 AM the next day — if at all.",
  sourceType: 'work', category: 'Small business ops', scope: 'India (all cities)', difficulty: 'Easy', buildTime: '2–3 weeks', heat: 'rising',
  statLine: '83 India job posts + 8 Upwork posts on telecalling, WhatsApp & inbound sales',
  evidenceCount: 83,
  stats: [
    { value: '25', label: 'India telecalling job posts in a single Indeed query (Dec 2026)' },
    { value: '₹5k–35k', label: 'monthly salary range across telecaller roles — from WFH admissions to real-estate sales' },
    { value: '₹15–20k', label: 'offered to a real-estate telecaller in Gwalior to follow up enquiries and book site visits' },
    { value: '$20', label: 'what a studio owner on Upwork offered for a WhatsApp keyword-reply automation fix' },
  ],
  evidence: [
    ev('indeed-telecalling-01'), ev('indeed-telecalling-03'), ev('indeed-telecalling-02'), ev('indeed-customer-support-02'),
    indeed('indeed__whatsapp.json', 'https://in.indeed.com/viewjob?jk=f6a297bfd5d026e0'),
    indeed('indeed__whatsapp.json', 'https://in.indeed.com/viewjob?jk=a89637ed1677b313'),
    upwork('upwork__whatsapp-automation.json', 'https://www.upwork.com/jobs/~022137134525465070319'),
  ],
  evidenceLabel: '83 India job posts (Indeed) + 8 Upwork posts mined',
  evidenceNote: 'Indeed India job posts across telecalling, customer-support and WhatsApp keywords, plus Upwork job posts (Dec 2026). Quotes are real post text, lightly trimmed.',
  whoSuffers: [
    'Coaching institutes, real-estate offices, clinics and immigration consultants',
    'Telecallers stuck in low-wage, high-turnover roles',
    'Customers who message a business at night and hear back tomorrow — or never',
    'Owners who lose paid leads to slow follow-up',
  ],
  whyNow: "WhatsApp is where Indian SMB enquiries actually land, but most businesses reply manually from one person's phone. Meanwhile, even overseas SMB owners are on Upwork paying to fix WhatsApp's weak built-in auto-replies. A vertical AI receptionist for Indian SMBs — trained on admissions, site visits, clinic bookings — is now cheap to build.",
  problem: "High-intent leads come in as missed calls, WhatsApp messages and Instagram DMs at all hours. SMBs solve it by hiring telecallers who work fixed shifts, follow up inconsistently, and quit often. Owners can't see which leads are hot, and customers wait hours for basic answers about price, timings or location.",
  gap: 'A WhatsApp-first AI receptionist trained on the business\'s own price list, location, services and FAQs that replies in seconds in the customer\'s language, asks 2–3 qualifying questions and books a slot or hands off to a human with a summary. Horizontal chatbots exist; verticalized for Indian SMB sales teams is the gap.',
  build: {
    what: "ReplyDost: connect a business's WhatsApp number, upload its services, prices, timings and location; ReplyDost answers every enquiry in seconds, qualifies the lead, books appointments and sends the owner a daily hot-lead list.",
    features: [
      'WhatsApp + Instagram DM auto-reply trained on the business info',
      'Lead qualification flow (budget, timeline, location) + hot/warm scoring',
      'Appointment/visit booking with reminders',
      'Owner daily digest: new leads, unanswered chats, follow-ups due',
      'Human handoff with full chat summary; Hinglish and regional languages',
    ],
    stack: ['WhatsApp Cloud API', 'LLM + RAG on business docs', 'Node.js / Next.js', 'Supabase', 'Razorpay'],
    monetization: [
      '₹1,499–3,999/month per business by message volume',
      'Setup fee — ₹2,999 onboarding and content upload',
      'White-label for local marketing agencies',
      'Lead-booking commission for high-ticket verticals',
    ],
    validation: [
      'Install on WhatsApp for 3 local businesses (coaching, clinic, real-estate) for 2 weeks',
      'Measure reply time, qualified leads and bookings vs manual telecalling',
      'Interview 5 telecallers/owners to see what they would pay to replace the night shift',
    ],
  },
  personas: ['founder', 'smallbiz', 'freelancer', 'jobseeker'],
  skills: ['ai', 'code', 'growth', 'ops'],
  tags: ['WhatsApp', 'AI receptionist', 'Small business', 'Sales'],
  professions: ['Small business owners', 'Telecallers', 'Sales teams', 'Marketing agencies'],
  interests: ['smb', 'whatsapp', 'ai', 'sales'],
  searchTerms: ['telecaller jobs', 'whatsapp automation', 'admission counsellor', 'missed calls leads', 'whatsapp business api'],
});

// ============================================================
// 13. WORK — GST / Tally micro-SMB compliance
// ============================================================
problems.push({
  id: 'gst-tally-micro-smb',
  title: 'Micro-businesses need GST & Tally help — and a part-time accountant costs ₹3,000 just to start',
  pitch: "From a Chandigarh infra firm hiring a part-time accountant at ₹3,000–5,000/month to a CA firm hunting GST executives at ₹10,000–30,000, small businesses are desperate for compliance help. Owners do it themselves, late, and pay penalties.",
  sourceType: 'work', category: 'Small business ops', scope: 'India (all states)', difficulty: 'Medium', buildTime: '4–6 weeks', heat: 'rising',
  statLine: '50 GST & Tally job posts among 400 India jobs mined',
  evidenceCount: 50,
  stats: [
    { value: '₹3,000–5,000', label: 'monthly pay for a part-time accountant at a Chandigarh infra firm' },
    { value: '25 + 25', label: 'GST and Tally job posts in our 400-post India sample (Indeed)' },
    { value: '₹10k–30k', label: 'what a CA firm pays a GST & Accounts Executive to handle multiple clients' },
    { value: '58', label: 'job posts mentioning Tally in the 400-job sample' },
  ],
  evidence: ['indeed-gst-01', 'indeed-gst-02', 'indeed-tally-01', 'indeed-gst-03', 'indeed-billing-01', 'indeed-tally-03'].map(ev),
  evidenceLabel: '6 of 400 India job posts mined (Indeed, Dec 2026)',
  whoSuffers: [
    'Kirana shops, traders and proprietors under GST',
    'Freelancers and small agencies filing GST returns',
    'Micro-manufacturers and contractors',
    'Junior accountants juggling many clients manually',
  ],
  whyNow: 'GST filing deadlines, e-invoicing and TDS rules keep getting stricter; India has millions of micro-SMBs but only a fraction can afford a full-time accountant. WhatsApp + LLM can turn a photo of a bill into a filing-ready ledger at a price point (₹299–999/month) micro-businesses can afford.',
  problem: "GST compliance for micro-businesses is still a shoebox of paper bills handed to a part-time accountant who shows up once a week. Errors and late filings trigger penalties; small firms can't afford a ₹15,000/month full-time accountant, and CA firms are overloaded.",
  gap: "A WhatsApp-first GST assistant for micro-SMBs: snap bills → auto-extract purchase and sales data → GSTR-1/3B preparation summary → share with the CA or file directly. Focus on the 5–40 invoice/month business for which Zoho or Tally is too heavy.",
  build: {
    what: 'GSTGuru: send purchase and sale bills on WhatsApp, get a clean ledger and a filing-ready GSTR summary every month, reminders for due dates, and a one-click export your accountant will love.',
    features: [
      'Bill photo/PDF → GSTIN, HSN/SAC and tax split extraction',
      'Monthly GSTR-1/3B summary + input credit tracker',
      'Due-date reminders and late-fee estimator',
      'Accountant sharing link/export (Tally, Excel, JSON)',
      'Freelancer plan: invoice generator with GST and payment link',
    ],
    stack: ['WhatsApp Cloud API', 'LLM extraction', 'GSTN/IRP sandbox APIs', 'Razorpay', 'Supabase'],
    monetization: [
      '₹499–999/month subscription by invoice count',
      '₹199 per quarter plan for freelancers',
      'CA practice dashboard licence — ₹2,999/month for 25 clients',
      'Lending and tax-saving affiliate products',
    ],
    validation: [
      'Do GST roster work manually for 5 local shops for a month; record time and errors',
      "Ask 10 CA firms if they'd use a client-facing bill collection tool",
      'Pre-sell to 10 freelancers on LinkedIn',
    ],
  },
  personas: ['smallbiz', 'founder', 'freelancer', 'jobseeker'],
  skills: ['ai', 'code', 'ops', 'growth'],
  tags: ['GST', 'Tally', 'SMB', 'WhatsApp'],
  professions: ['Shop owners', 'Freelancers', 'Accountants', 'Contractors'],
  interests: ['smb', 'gst', 'finance', 'automation'],
  searchTerms: ['gst filing small business', 'part time accountant', 'tally operator', 'gst accountant', 'gstr-1'],
});

// ============================================================
// 14. WORK — low-paid content/reels interns vs local brand demand
// ============================================================
problems.push({
  id: 'reels-sweatshop-local-brands',
  title: 'Local brands want daily reels, so they post ₹3,000/month video-editing internships',
  pitch: "A studio wants a video editor intern for ₹3,000–5,000/month; a study-abroad channel offers ₹1,500–2,300/week; social-media interns get ₹5,000/month to run 3 platforms. Local businesses need content but can't afford agencies — students pay the price.",
  sourceType: 'work', category: 'Careers & internships', scope: 'India (metros & remote)', difficulty: 'Easy', buildTime: '2–4 weeks', heat: 'rising',
  statLine: '70 media & creative job posts mined; stipends start at ₹3,000/month',
  evidenceCount: 70,
  stats: [
    { value: '₹3,000–5,000', label: 'monthly stipend offered by a WFH video-editing internship (Internshala)' },
    { value: '₹5,000', label: 'monthly stipend for a social-media manager intern in Delhi (Internshala)' },
    { value: '50', label: 'India video-editing and social-media job posts in our Indeed sample (25 each)' },
    { value: '₹1,500–2,300', label: 'weekly pay for a freelance video editor role — for a full YouTube channel' },
  ],
  evidence: ['intern-video-editing-01', 'intern-social-media-01', 'indeed-video-editing-01', 'indeed-social-media-01', 'indeed-graphic-designer-03', 'intern-video-editing-02'].map(ev),
  evidenceLabel: '20 Internshala listings + 50 Indeed job posts mined (Dec 2026)',
  whoSuffers: [
    'College students and freshers taking low-paid internships',
    "Local businesses that need reels but can't afford ₹30k agency retainers",
    'Freelance editors competing with ₹3k/month interns',
    'Small D2C brands',
  ],
  whyNow: "Reels are the main discovery channel for Indian SMBs and D2C brands, but agency retainers cost ₹25k–1L/month. AI editing, templated scripts and creator routing let a small team produce localised reels at ₹3k–5k/month per client — while paying editors fairly per output.",
  problem: "There's a structural mismatch: local businesses need a steady stream of short-form video but only have budgets of ₹3,000–10,000/month; students and freelancers supply cheap labour because they need 'experience'. Neither side gets real value: businesses get inconsistent content, interns get exploited and churn.",
  gap: 'A productised reel engine for local businesses: standardised shoot kit, script templates, AI-assisted editing and batch production, sold as a flat monthly subscription (₹2,999–4,999 for 12–16 reels). Editors are paid per reel with clear credits — not "unpaid internships".',
  build: {
    what: 'LocalReel: a monthly reels subscription for cafes, gyms, salons, coaching centres and boutiques — customers send raw clips on WhatsApp and get 12–16 branded reels with captions, hooks and a posting calendar.',
    features: [
      'WhatsApp clip intake with shoot checklist and shot prompts',
      'AI script/hook generator localised to the business',
      'Template-based editing with brand kit (fonts, colours, offers)',
      'Monthly content calendar + best-time posting reminders',
      'Editor marketplace: pay-per-reel with quality scoring, no unpaid work',
    ],
    stack: ['WhatsApp API', 'FFmpeg/CapCut templates + AI voiceovers', 'Canva/Figma templates', 'Node.js dashboard', 'Razorpay subscriptions'],
    monetization: [
      '₹2,999–4,999/month per business (12–16 reels)',
      'Add-ons: ad creatives and influencer collab sourcing',
      'Franchise/multi-outlet plans',
      'Editor marketplace commission',
    ],
    validation: [
      'Sign up 3 local businesses in one locality for a paid 2-week pilot at ₹999',
      'Test a WhatsApp intake flow for 20 clips and measure turnaround time',
      'Recruit 5 editors at ₹200–300/reel and track quality',
    ],
  },
  personas: ['student', 'freelancer', 'founder', 'smallbiz'],
  skills: ['content', 'growth', 'ops', 'ai'],
  tags: ['Reels', 'Content', 'Local business', 'Internships'],
  professions: ['Students', 'Freelance editors', 'Local business owners', 'D2C brands'],
  interests: ['creator-economy', 'content', 'smb', 'marketing'],
  searchTerms: ['video editing internship', 'social media internship', 'reels editor', 'local business marketing'],
});

// ============================================================
// 15. WORK — unpaid internships
// ============================================================
problems.push({
  id: 'unpaid-internship-trap',
  title: "Unpaid internships are free labour — and students can't verify the 'learning'",
  pitch: "From law firms to embassies, India's internship market runs on 'experience' instead of stipends. One unpaid intern was fired for refusing to do three jobs; a video-editing intern gets ₹3,000–5,000/month. Students can't tell real mentorship from exploitation.",
  sourceType: 'work', category: 'Careers & internships', scope: 'India', difficulty: 'Easy', buildTime: '2–4 weeks', heat: 'hot',
  statLine: "6 news stories + 20 listings; Trends breakout: 'ISRO unpaid internship debate'",
  evidenceCount: 26,
  stats: [
    { value: 'Breakout', label: "Google Trends rise for 'isro unpaid internship debate' in India over 12 months" },
    { value: '₹3,000–5,000', label: 'stipend on a work-from-home video-editing internship' },
    { value: '6 months', label: 'unpaid term sought by one embassy internship that went viral (Hindustan Times)' },
    { value: '3 jobs', label: 'what one unpaid intern said they were asked to do before being fired' },
  ],
  evidence: [
    ...['news-unpaid-internships-india-01', 'news-unpaid-internships-india-02', 'news-unpaid-internships-india-06', 'news-unpaid-internships-india-04', 'news-unpaid-internships-india-05'].map(ev),
    ev('intern-video-editing-01'), trend('unpaid internship'),
  ],
  evidenceLabel: 'News, Internshala listing & Google Trends (India)',
  evidenceNote: 'News headlines (2026), an Internshala listing and Google Trends related queries for India. Headlines link to the original articles; listing links to Internshala.',
  whoSuffers: [
    "Tier-2/3 college students who can't afford to work for free",
    'Law, media and design students',
    "Freshers tricked by 'learning opportunity' listings",
    "Parents funding their child's 'internship' commute and rent",
  ],
  whyNow: "The ISRO unpaid-internship debate went breakout on Google Trends in India and viral stories keep landing (an embassy seeking unpaid interns for 6 months; an intern fired for refusing three jobs). Students are angry, and colleges are under pressure to show placement outcomes.",
  problem: "Internship listings don't disclose whether a role is paid, how many hours are expected, or what the work actually is. Students accept unpaid or near-unpaid roles for 'experience', then do full-time work with no mentorship, and have no structured way to report exploitation or compare offers.",
  gap: 'A verified internship review layer: stipend and hours disclosed upfront, verified reviews from past interns (with proof), and a paid micro-project marketplace for students who need income. Complement it with a browser extension that flags unpaid listings and estimates a fair stipend by role and city.',
  build: {
    what: "InternTruth: an extension + community where students see verified stipends, hours and reviews for any internship, auto-flag unpaid listings, and get matched to paid micro-internships from SMBs (₹2,000–10,000, 1–2 weeks).",
    features: [
      'Browser extension showing stipend, hours and review data on Internshala/LinkedIn job pages',
      'Anonymous verified reviews (proof via offer letter or email)',
      'Stipend fairness estimator by role and city',
      'Paid micro-internship board with escrow payments',
      'Exploitation report pack: templates for college placement cells and authorities',
    ],
    stack: ['Chrome extension', 'Next.js', 'Supabase', 'Razorpay escrow', 'LLM for JD parsing'],
    monetization: [
      'Free reviews; paid micro-internship fee (10–15%)',
      'Employer verified badge (paid)',
      'College placement-cell dashboard licence',
      'Sponsored paid internships',
    ],
    validation: [
      'Collect 100 internship reviews from college WhatsApp groups in 2 weeks',
      'Launch the extension to one campus and measure installs and reviews',
      'Post 5 micro-gigs and see if students complete them for ₹2,000–5,000',
    ],
  },
  personas: ['student', 'jobseeker', 'freelancer', 'founder'],
  skills: ['content', 'growth', 'code', 'ops'],
  tags: ['Internships', 'Students', 'Stipends', 'Transparency'],
  professions: ['College students', 'Freshers', 'Career switchers', 'Parents'],
  interests: ['careers', 'internships', 'education', 'transparency'],
  searchTerms: ['unpaid internship', 'internship stipend', 'isro unpaid internship', 'video editing internship', 'internship review'],
});

// ============================================================
// 16. WORLD — UPI fraud recovery
// ============================================================
problems.push({
  id: 'upi-fraud-recovery',
  title: 'UPI fraud victims lose twice: once to scammers, once to the recovery maze',
  pitch: "₹1,701 crore was lost to UPI fraud in April–November 2026 across 19.45 lakh cases, per NDTV Profit/Sequretek. Victims report to 1930 and freeze the beneficiary account — then wait months, get contradictory bank responses, or hire a lawyer to recover ₹14,600.",
  sourceType: 'world', category: 'Money, fraud & insurance', scope: 'India (all states)', difficulty: 'Medium', buildTime: '3–4 weeks', heat: 'hot',
  statLine: '28 evidence points: Indian Reddit threads, 6 news reports, X posts & Google Trends',
  evidenceCount: 28,
  stats: [
    { value: '₹1,701 cr', label: 'UPI fraud in Apr–Nov 2026 across 19.45 lakh cases, as quoted on X by Sequretek citing NDTV Profit' },
    { value: 'First 3 days', label: 'the window that decides how much of a UPI scam you can recover (Economic Times)' },
    { value: '₹25,000', label: "small-fraud cover under RBI's new rules from 1 Jan 2027, per posts on X" },
    { value: '₹14.6k–34.5k', label: 'amounts victims are trying to recover in the Reddit threads we mined' },
  ],
  evidence: [
    ev('reddit-upi-fraud-refund-01'), ev('reddit-upi-fraud-refund-03'), ev('reddit-upi-fraud-refund-02'),
    ev('news-upi-fraud-refund-02'), ev('news-upi-fraud-refund-01'), ev('news-upi-fraud-refund-06'), ev('news-upi-fraud-refund-03'),
    tweet(TW_UPI, '2137438507702567137'), tweet(TW_UPI, '2137451048851685712'), tweet(TW_UPI, '2137430330906992992'),
  ],
  evidenceLabel: 'Indian Reddit posts, news, X posts and Google Trends (2026)',
  evidenceNote: 'Reddit posts from r/LegalAdviceIndia and r/IndianCyberHub, news headlines, X posts and Google Trends related queries (Dec 2026). Quotes are real public posts, lightly trimmed.',
  whoSuffers: [
    "Students and gig workers who lose a month's income",
    'Small traders and shopkeepers hit by QR/collect-request scams',
    'Senior citizens targeted by screen-sharing scams',
    'Anyone who reported to 1930 and is stuck waiting for the bank',
  ],
  whyNow: "RBI's new rules from 1 January 2027 expand small-fraud compensation (up to ₹25,000) and change SMS-alert norms, but victims still have to file and follow up themselves. Consumer commissions are ordering banks to pay (₹85,000 in Telangana), giving a growing body of precedent an AI copilot can cite.",
  problem: 'When a UPI fraud happens, a victim must act within minutes (call 1930, file NCRP, inform the bank, freeze the beneficiary account) and then chase the bank, cyber cell and Ombudsman for months. Most people don\'t know the deadlines, evidence needed, or escalation ladder; many give up or pay lawyers more than the lost amount.',
  gap: 'A guided recovery copilot that works in the first 3 days and after: interactive checklist for 1930/NCRP/bank, auto-generated complaint and account-hold letters, deadline tracker, RBI Ombudsman escalation, and precedent search. Revenue from flat packs/success fees and legal-aid partnerships.',
  build: {
    what: 'UPIRecover: a WhatsApp/app copilot that walks a victim through 1930, the cybercrime portal and the bank hold request in under 10 minutes, generates every letter, tracks the bank\'s clock, and escalates to the RBI Ombudsman with precedents.',
    features: [
      'First-10-minutes emergency flow: 1930 call, NCRP complaint, bank hotline and written intimation',
      'Auto-drafted account-hold and transaction-dispute letters',
      'Case dashboard with deadlines (bank response, Ombudsman eligibility)',
      'Precedent library of consumer commission orders (₹85k Telangana, ₹1.5L Chandigarh)',
      'Optional ₹49–99 escalation pack or success fee',
    ],
    stack: ['WhatsApp Cloud API', 'Next.js', 'LLM for drafting', 'Supabase', 'Razorpay'],
    monetization: [
      'Flat ₹99–199 per case for the document pack',
      'Success fee (10–15%) on the recovered amount',
      'Partnerships with cyber-lawyers and consumer NGOs',
      'B2B employee financial-safety benefit',
    ],
    validation: [
      "Post a free 'UPI fraud recovery checklist' on Reddit/X and track how many people DM for help",
      'Hand-hold 10 real cases and measure recovery rate and time',
      'Interview 2 cyber lawyers to price escalation support',
    ],
  },
  personas: ['anyone', 'student', 'professional', 'founder', 'smallbiz'],
  skills: ['ai', 'code', 'content', 'growth'],
  tags: ['UPI fraud', 'Cybercrime', 'Recovery', 'Consumer rights'],
  professions: ['Students', 'Small traders', 'Senior citizens', 'Working professionals'],
  interests: ['fraud', 'payments', 'legal', 'ai'],
  searchTerms: ['upi fraud refund', '1930 complaint', 'money deducted upi', 'cyber crime complaint', 'upi fraud recovery'],
});

// ============================================================
// 17. WORLD — health insurance claim rejections
// ============================================================
problems.push({
  id: 'health-claim-rejection-appeal',
  title: 'Health insurance claims rejected in 20 minutes — then patients fight for years',
  pitch: "A 10-year Star Health customer's cataract claim rejected over a 'limit'; Care Health and Aditya Birla claimants chasing money after submitting every document; a 75-year-old told to fight Max Bupa in court over a ₹10 lakh cardiac claim. Claim rejection is now a middle-class crisis.",
  sourceType: 'world', category: 'Money, fraud & insurance', scope: 'India (all states)', difficulty: 'Medium', buildTime: '4–6 weeks', heat: 'hot',
  statLine: "22 evidence points: 15 X posts, 6 news reports & Trends 'health insurance claim'",
  evidenceCount: 22,
  stats: [
    { value: '28 / 100', label: "average Google Trends interest in 'health insurance claim' in India over 12 months (peak 100)" },
    { value: '20 minutes', label: 'time in which one cashless claim was rejected, per a post on X' },
    { value: '₹10 lakh', label: 'cardiac claim a consumer court ordered Max Bupa to pay a 75-year-old, plus interest (per X)' },
    { value: '5+ years', label: "continuous policy renewal that didn't stop one insurer from rejecting a claim" },
  ],
  evidence: [
    tweet(TW_HEALTH, '2136801812707713496'), tweet(TW_HEALTH, '2137486606961610954'), tweet(TW_HEALTH, '2137440938087821751'),
    tweet(TW_HEALTH, '2136655665297084621'),
    ev('news-health-insurance-claim-rejected-india-01'), ev('news-health-insurance-claim-rejected-india-03'),
    ev('news-health-insurance-claim-rejected-india-05'), ev('news-health-insurance-claim-rejected-india-06'),
    trend('health insurance claim'),
  ],
  evidenceLabel: '15 X posts, 6 news reports and Google Trends (India)',
  evidenceNote: 'Posts on X (Dec 2026), news headlines (2026) and Google Trends related queries for India. Quotes are real public posts, lightly trimmed.',
  whoSuffers: [
    'Middle-class families facing ₹5–10 lakh hospital bills',
    'Senior citizens with chronic conditions',
    'Policyholders who bought through agents without understanding exclusions',
    'Patients in Tier-2/3 cities with cashless network gaps',
  ],
  whyNow: 'IRDAI is pushing real-time claim tracking and transparency (Nov 2026), and consumer courts are awarding interest and damages. People now post rejections on X within hours — yet most policyholders still don\'t know how to match their policy T&C against the rejection reason. An AI appeal copilot has never been more timely.',
  problem: "Health insurers reject or part-pay claims citing exclusions, room-rent caps, 'congenital' or 'pre-existing' clauses and non-disclosure. Patients don't get a clause-level explanation, don't know the insurer's own grievance and Ombudsman timelines, and lawyers cost more than many claims.",
  gap: "An AI claim-appeal copilot: upload policy PDF, rejection letter and hospital docs; it finds the exact clause the insurer used, checks it against IRDAI rules and the policy wording, drafts the insurer grievance and IRDAI Bima Bharosa/Ombudsman complaint, and tracks deadlines. Consumer-commission precedents can be cited automatically.",
  build: {
    what: 'ClaimSaathi: a document-in, appeal-out copilot for rejected or underpaid health claims — clause analysis, appeal letter, Ombudsman filing pack and deadline tracker, with optional expert review.',
    features: [
      'Policy + rejection letter upload → clause vs reason mismatch analysis',
      'Auto-drafted insurer grievance and Ombudsman complaint',
      'Deadline tracker (insurer 15/30 days, Ombudsman timelines)',
      'Precedent and IRDAI circular library with citations',
      'Human expert add-on (tie-up with consumer lawyers)',
    ],
    stack: ['Next.js', 'LLM + OCR + RAG on policy docs', 'Supabase', 'Razorpay', 'WhatsApp'],
    monetization: [
      'Flat ₹299–499 per appeal pack',
      '15–20% success fee on recovered amount',
      'Employee benefit plan via HR/insurtech partnerships',
      'Expert review upsell',
    ],
    validation: [
      'Run 5 real rejection letters from X/Reddit through a manual AI pipeline and check clause accuracy',
      'Offer free appeals to 10 people posting rejections on X',
      'Talk to 2 consumer lawyers and 1 IRDAI Ombudsman practitioner',
    ],
  },
  personas: ['anyone', 'professional', 'founder', 'student'],
  skills: ['ai', 'content', 'code', 'growth'],
  tags: ['Health insurance', 'Claims', 'Appeals', 'IRDAI'],
  professions: ['Patients', 'Senior citizens', 'Working professionals', 'Policyholders'],
  interests: ['insurance', 'health', 'legal', 'ai'],
  searchTerms: ['health insurance claim rejected', 'cashless claim rejected', 'insurance claim appeal', 'ombudsman insurance', 'claim settlement ratio'],
});

// ============================================================
// 18. WORLD — elderly care / ageing India
// ============================================================
problems.push({
  id: 'elderly-care-india',
  title: '150 million seniors, no coordinated care — and their children manage from another time zone',
  pitch: "India's elderly population is heading to nearly 150 million with no coordinated care system. 'Old age home near me' hits 100/100 on Google Trends; news calls out care gaps and a booming organised market. NRI children manage doctor visits, medicines and emergencies over 2 AM calls.",
  sourceType: 'world', category: 'Health & care', scope: 'India (metros + Tier-2/NRI families)', difficulty: 'Hard', buildTime: '6–8 weeks', heat: 'rising',
  statLine: "13 evidence points: 6 news reports, caregiver forums & Trends 'old age home near me'",
  evidenceCount: 13,
  stats: [
    { value: '~150 million', label: 'elderly people in India with no coordinated care plan (TheWire, Dec 2026)' },
    { value: '100 / 100', label: "Google Trends peak for 'old age home near me'; also top searches for Chennai, Delhi, Pune & Bengaluru" },
    { value: '28 / 100', label: "average 12-month Google Trends interest for 'old age home' in India (peak 35)" },
    { value: '46 / 100', label: "relative search interest for 'free old age home' — affordability is a top worry" },
  ],
  evidence: [
    ev('news-elderly-care-india-05'), ev('news-elderly-care-india-03'), ev('news-elderly-care-india-01'), ev('news-elderly-care-india-04'),
    ev('reddit-elderly-parents-care-02'), ev('reddit-elderly-parents-care-01'), trend('old age home'),
  ],
  evidenceLabel: 'News (2026), global caregiver forums & Google Trends (India)',
  evidenceNote: "News headlines about India's elder-care gap, two high-engagement caregiver threads from global Reddit communities, and Google Trends related queries for India.",
  whoSuffers: [
    'NRI children managing parents in India',
    'Working children living in another Indian city',
    'Bed-bound or single seniors with no full-time caregiver',
    'Senior couples in Tier-2/3 towns',
  ],
  whyNow: "India's senior population is growing faster than any care infrastructure; Business Standard and IBEF flag an 'organised elder care ecosystem' opportunity, and searches like 'old age home near me' and 'free old age home' keep rising. Remote-work and NRI wealth make families willing to pay for trustworthy managed care.",
  problem: "Elder care in India is informal: a neighbour, a reluctant relative, or an unvetted attendant. Adult children living far away have no visibility into medicines, doctor visits, food, safety or emergencies. Old-age homes are feared and hard to compare; home-nursing agencies are opaque and unreliable.",
  gap: "A managed elder-care layer with verified local partners: tele-verification of the parent's wellbeing, medicine home delivery, doctor and vaccine visits, bill payments, and a weekly WhatsApp care report. Trust is the product, not the staffing. NRI families are the highest willingness-to-pay segment.",
  build: {
    what: 'CareBridge: a care concierge and dashboard for families caring for parents in India — vetted attendant visits with check-ins, medicine delivery reminders, teleconsults, emergency escalation and a monthly health report for NRI children.',
    features: [
      'Verified local care partners (attendants, nurses, labs, pharmacies)',
      'Weekly visit + photo check-in shared on WhatsApp',
      'Medicine reminders, lab tests and doctor appointments',
      '24×7 emergency escalation and hospital admission support',
      'Family dashboard with bills, reports and care plan',
    ],
    stack: ['WhatsApp Business API', 'Next.js dashboard', 'Razorpay / payment links', 'Partner ops CRM (Airtable)', 'LLM summariser for care reports'],
    monetization: [
      'Monthly care plans — ₹2,999–9,999 depending on level',
      'One-time services — doctor visit, lab pickup, emergency',
      'Annual NRI family plan',
      'Assisted-living and old-age-home discovery commissions',
    ],
    validation: [
      'Interview 15 NRI families (Reddit/LinkedIn/WhatsApp) about current parent-care arrangements and budget',
      'Run a white-glove pilot with 5 families in one city using partner attendants',
      'Partner with 2 home-nursing agencies on per-visit commission',
    ],
  },
  personas: ['anyone', 'professional', 'founder', 'freelancer'],
  skills: ['ops', 'growth', 'code', 'content'],
  tags: ['Elder care', 'NRI', 'Ageing', 'Care concierge'],
  professions: ['NRI children', 'Working professionals', 'Senior citizens', 'Caregivers'],
  interests: ['health', 'ageing', 'care', 'nri'],
  searchTerms: ['old age home near me', 'elder care india', 'caretaker for parents', 'nri parents care', 'home nursing'],
});

// ============================================================
// 19. WORLD — EV charging in apartments
// ============================================================
problems.push({
  id: 'ev-charging-apartments',
  title: "EV owners can't charge at home: basements banned, RWAs blocking, no 'right to charge'",
  pitch: "EV buyers in Indian apartments are being told they can't install a charger in their own parking slot — bans in basements, cautious RWAs, wiring and cost disputes. News calls for a statutory 'Right to Charge'; apartments are stalling the EV revolution.",
  sourceType: 'world', category: 'Housing & societies', scope: 'India (metros & Tier-1)', difficulty: 'Medium', buildTime: '4–6 weeks', heat: 'rising',
  statLine: '6 major 2026 India reports on apartment EV charging bottlenecks',
  evidenceCount: 6,
  stats: [
    { value: '6', label: 'major India reports in 2026 on apartment EV charging bottlenecks we mined' },
    { value: 'Banned', label: 'private EV chargers being blocked in basements by housing societies (CarAndBike, Jun 2026)' },
    { value: 'Mandatory', label: 'EV charging in apartments moving towards a mandate (Metro India, Apr 2026)' },
    { value: 'No law yet', label: "India has no statutory 'right to charge' — experts say it needs one (Down To Earth)" },
  ],
  evidence: ['news-ev-charging-india-03', 'news-ev-charging-india-02', 'news-ev-charging-india-05', 'news-ev-charging-india-04', 'news-ev-charging-india-01', 'news-ev-charging-india-06'].map(ev),
  evidenceLabel: '6 India news reports mined (Apr–Jul 2026)',
  whoSuffers: [
    'Apartment EV owners in metros',
    'Housing societies and RWAs unsure about safety and load',
    'EV buyers in Tier-2 cities where public charging is sparse',
    'Landlords and tenants splitting charger costs',
  ],
  whyNow: "EV sales are growing, but home charging — the cheapest and most convenient option — is stuck in RWA approvals and old buildings' electrical infrastructure. States are pushing mandates, and 2026 coverage shows societies still blocking chargers; a neutral installer/approval platform can standardise the process.",
  problem: 'Installing an EV charger in an apartment needs RWA approval, load assessment, wiring from the meter to the parking slot, safety compliance and cost-sharing. Owners face arbitrary refusals, no standard process, and no trusted vendor — so some buy petrol cars despite wanting an EV.',
  gap: "A 'Right to Charge' toolkit and installation marketplace: an RWA-ready proposal pack (safety, load, metering, cost), empanelled electricians, load audit, shared-charger billing software for societies, and a community map of EV-friendly buildings.",
  build: {
    what: "ChargeNest: get society approval in two weeks with a ready RWA proposal pack and safety certificate, then book a vetted installer and split/share charging costs via an app — and find EV-ready apartments when house-hunting.",
    features: [
      'Flat-specific proposal generator for RWAs (load, safety, billing)',
      'Empanelled installer marketplace with standardised pricing',
      'Shared charging billing (per-unit split) for societies',
      'EV-friendly society certification and map',
      'Subsidy and state policy tracker',
    ],
    stack: ['Next.js PWA', 'Partner CRM', 'Maps', 'Razorpay', 'WhatsApp'],
    monetization: [
      'Installation lead fee/commission — ₹1,000–3,000 per install',
      'Society billing SaaS — ₹999/month',
      'EV-friendly society certification',
      'Tie-ups with EV OEMs and charging companies',
    ],
    validation: [
      'Survey 30 apartment EV owners and 10 RWA secretaries on blockers',
      'Close 3 charger installs with a local electrician partner as a pilot',
      "Publish a free 'RWA EV charger proposal template' and measure downloads and leads",
    ],
  },
  personas: ['founder', 'professional', 'smallbiz', 'anyone'],
  skills: ['ops', 'growth', 'code', 'content'],
  tags: ['EV charging', 'Housing societies', 'Clean energy', 'RWA'],
  professions: ['EV owners', 'RWA members', 'Apartment buyers', 'Electricians'],
  interests: ['energy', 'ev', 'housing', 'policy'],
  searchTerms: ['ev charging apartment', 'ev charger society', 'rwa ev charging', 'home ev charging india'],
});

// ============================================================
// 20. WORLD — rent deposit disputes
// ============================================================
problems.push({
  id: 'rent-deposit-dispute',
  title: "Landlords keep deposits: ₹52,000 deducted for 'lift usage' and 'AC service'",
  pitch: "A Bengaluru tenant had ₹52,000 cut from the deposit for 'lift usage' and 'AC service'; experts say deposit disputes are widespread. Most tenants don't know what landlords can legally deduct — or how to fight back without a lawyer.",
  sourceType: 'world', category: 'Housing & societies', scope: 'India (metros & Tier-1)', difficulty: 'Easy', buildTime: '2–4 weeks', heat: 'rising',
  statLine: '6 India deposit-dispute reports mined; one ₹52,000 deduction went viral',
  evidenceCount: 6,
  stats: [
    { value: '₹52,000', label: "deducted by a Bengaluru landlord for 'lift usage' and 'AC service' (Indian Express)" },
    { value: '11 months', label: 'why most Indian rental agreements are 11 months — and why deposits become leverage (Swarajya)' },
    { value: '6', label: 'India deposit-dispute explainers and reports we mined (Business Standard, Moneycontrol, Indian Express...)' },
    { value: 'Model Tenancy Act', label: 'framework states are slowly adopting, with deposit caps and dispute mechanisms' },
  ],
  evidence: [
    ev('news-rent-deposit-dispute-india-02'), ev('news-rent-deposit-dispute-india-01'), ev('news-rent-deposit-dispute-india-06'),
    ev('news-rent-deposit-dispute-india-04'), ev('news-rent-deposit-dispute-india-03'),
  ],
  evidenceLabel: '6 India news reports and explainers mined (2026)',
  whoSuffers: [
    'IT and startup workers relocating between cities',
    'Students and bachelors renting flats',
    'Tenants in informal 11-month agreements',
    'Landlords who also face bad tenants (two-sided trust gap)',
  ],
  whyNow: "Rents are rising and deposit disputes are going viral (₹52,000 for 'lift usage'). The Model Tenancy Act pushes formal agreements and deposit limits, and states are gradually adopting it. A move-in/move-out audit plus demand-notice tool rides this wave.",
  problem: "Rental deposits are often 2–6 months' rent, held informally. When a tenant leaves, landlords deduct arbitrary amounts with no proof of damage; tenants lack move-in photos, an inventory, legal knowledge of 'normal wear and tear', and the cost or time to sue. Most quietly forfeit the deposit.",
  gap: "A deposit-protection toolkit: a move-in condition audit (time-stamped photos and inventory report signed by both parties), a plain-English calculator of legal deductions in your state, and an auto-generated demand notice or consumer forum complaint if the deposit is withheld. Landlords can use the same audit as independent proof.",
  build: {
    what: "DepositDost: a mobile app that creates a signed move-in inventory with timestamped photos, stores your agreement and payment proof, and — if your landlord keeps the deposit — generates a legal demand notice and consumer forum complaint in minutes.",
    features: [
      'Move-in photo/video audit + inventory PDF (signed via OTP)',
      "State-wise deposit deduction rules and 'normal wear and tear' explainer",
      'Demand notice + consumer forum complaint generator',
      'Notice timeline tracker (14/30 days)',
      'Optional escrow deposit product with partner banks/NBFCs',
    ],
    stack: ['PWA', 'Supabase storage', 'LLM drafting', 'Razorpay', 'WhatsApp'],
    monetization: [
      'Free audit; ₹199 per demand-notice pack',
      'Success fee (10%) on recovered deposit',
      'Escrow partnership revenue share',
      'Premium subscription for frequent movers and companies',
    ],
    validation: [
      "Build a free 'deposit deduction rights' checklist PDF and collect emails from relocation communities",
      'Help 5 tenants draft demand notices and track outcomes',
      'Interview 5 landlords to ensure the inspection report feels fair to both sides',
    ],
  },
  personas: ['student', 'professional', 'freelancer', 'founder'],
  skills: ['code', 'content', 'ai', 'growth'],
  tags: ['Rent deposit', 'Tenants', 'Legal tech', 'Housing'],
  professions: ['IT professionals', 'Students', 'Bachelors', 'Landlords'],
  interests: ['housing', 'renting', 'legal', 'consumer-rights'],
  searchTerms: ['security deposit not refunded', 'landlord deposit deduction', 'rent agreement 11 months', 'deposit dispute india'],
});

// ============================================================
// Finalize
// ============================================================
const SOURCES = ['online', 'offline', 'work', 'world'];
const PERSONAS = ['student', 'freelancer', 'founder', 'jobseeker', 'professional', 'smallbiz', 'anyone'];
const SKILLS = ['code', 'content', 'growth', 'ai', 'ops', 'ideas'];
const DIFFS = ['Easy', 'Medium', 'Hard'];
const HEATS = ['hot', 'rising', 'steady'];

// totals from raw files
let totalRows = 0, playRows = 0;
const apiSeen = new Set();
for (const f of fs.readdirSync(RAW).filter((f) => f.endsWith('.json'))) {
  const j = JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8'));
  const n = Array.isArray(j.data) ? j.data.length : 0;
  totalRows += n;
  apiSeen.add(j.api || f.split('__')[0]);
  if (f.startsWith('play__')) playRows += n;
}

// validate + finalize each problem
const ids = new Set();
const errors = [];
for (const p of problems) {
  if (ids.has(p.id)) errors.push('Duplicate id ' + p.id);
  ids.add(p.id);
  if (!SOURCES.includes(p.sourceType)) errors.push(p.id + ' bad sourceType');
  if (!DIFFS.includes(p.difficulty)) errors.push(p.id + ' bad difficulty');
  if (!HEATS.includes(p.heat)) errors.push(p.id + ' bad heat');
  for (const k of p.personas) if (!PERSONAS.includes(k)) errors.push(p.id + ' bad persona ' + k);
  for (const k of p.skills) if (!SKILLS.includes(k)) errors.push(p.id + ' bad skill ' + k);
  if (!p.evidence?.length) errors.push(p.id + ' has no evidence');
  for (const e of p.evidence || []) if (!e.url) errors.push(p.id + ' evidence missing url: ' + e.quote?.slice(0, 40));
  if (!p.quote && p.evidence?.length) {
    const q = p.evidence[0];
    p.quote = { text: q.quote, source: q.source, meta: q.meta };
  }
  if (!p.statLine) p.statLine = `${p.evidenceCount || p.evidence.length} evidence points`;
  const req = ['title', 'pitch', 'category', 'scope', 'buildTime', 'stats', 'evidence', 'evidenceLabel', 'whoSuffers', 'whyNow', 'problem', 'gap', 'build', 'tags', 'professions', 'interests', 'searchTerms'];
  for (const k of req) if (!p[k] || (Array.isArray(p[k]) && !p[k].length)) errors.push(p.id + ' missing ' + k);
  for (const k of ['what', 'features', 'stack', 'monetization', 'validation']) if (!p.build?.[k]) errors.push(p.id + ' missing build.' + k);
}
const bySource = {};
for (const p of problems) bySource[p.sourceType] = (bySource[p.sourceType] || 0) + 1;
if (problems.length !== 20) errors.push('Expected 20 problems, got ' + problems.length);
for (const s of SOURCES) if (bySource[s] !== 5) errors.push(`Expected 5 ${s} problems, got ${bySource[s] || 0}`);
if (errors.length) {
  console.error('VALIDATION ERRORS:\n' + errors.join('\n'));
  process.exit(1);
}

const out = {
  meta: {
    title: 'ProblemHunt',
    generatedAt: new Date().toISOString(),
    problemCount: problems.length,
    evidenceCount: totalRows,
    reviewsMined: playRows,
    sources: apiSeen.size,
    bySource,
    note: 'Evidence collected from public India sources via Mindcase APIs, Dec 2026. Quotes are lightly trimmed; click through to verify original posts.',
  },
  problems,
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log('Wrote', OUT);
console.log('problems:', problems.length, 'bySource:', bySource);
console.log('meta:', JSON.stringify(out.meta));
console.log('evidence items shown:', problems.reduce((a, p) => a + p.evidence.length, 0));
console.log('size KB:', (fs.statSync(OUT).size / 1024).toFixed(1));
