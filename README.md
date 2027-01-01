# ProblemHunt India

**20 real India-first startup problems backed by 2,254 public evidence points — free, no login.**

[![Live site](https://img.shields.io/badge/live-problemhunt--in.web.app-FFD43B?style=for-the-badge)](https://problemhunt-in.web.app/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=for-the-badge)](LICENSE)
[![Problems](https://img.shields.io/badge/problems-20-111?style=for-the-badge)](https://problemhunt-in.web.app/problems)
[![Evidence points](https://img.shields.io/badge/evidence%20points-2%2C254-111?style=for-the-badge)](https://problemhunt-in.web.app/problems)

**Live site:** https://problemhunt-in.web.app/

| Page | Link |
|---|---|
| What problem should I solve in India? | https://problemhunt-in.web.app/startup-problems-india |
| All 20 problems | https://problemhunt-in.web.app/problems |
| Step-by-step India help guides (7) | https://problemhunt-in.web.app/guides |
| Problem matcher (10 seconds) | https://problemhunt-in.web.app/#/match |
| About & independence note | https://problemhunt-in.web.app/about |

![ProblemHunt India homepage](public/ui-shots/home-1440.jpg)

> **Independence:** ProblemHunt India is an independent project at **problemhunt-in.web.app**. It is **not affiliated** with problemhunt.pro, problemhunt.org or Product Hunt.

---

## What is ProblemHunt India?

Most startup idea lists are generated guesses. ProblemHunt India starts from real public complaints, reviews, job posts and news from India, then turns them into deep, buildable problem briefs.

Every problem page includes:

- **Real evidence with links** — trimmed public quotes with click-through links to the original review, post, job listing or news article
- **Who suffers** — the actual students, working professionals, families, small businesses and consumers facing it
- **Why now** — the rule, habit or technology change that makes the problem urgent
- **The market gap** — what is missing today and who is failing to serve it
- **A concrete build plan** — what to build first, skills needed, personas and difficulty
- **Search terms and raw stats** — so you can validate demand yourself

All 20 problems are split across four source types (5 each): Online & Software, Offline & Local, Work & Freelance, and World & Industry. The site also includes a **10-second matcher** that filters problems by your skills, time, profession and interests, plus **7 practical help guides** for Indians dealing with stuck refunds, UPI fraud, rejected insurance claims, rent deposits, IRCTC Tatkal failures, hotel refunds and GST/Tally filing.

### The dataset at a glance

| Metric | Value |
|---|---|
| Problems | 20 |
| Evidence points | 2,254 |
| Play Store reviews mined | 1,301 |
| Public sources | 11 |
| Source types | 4 (online, offline, work, world — 5 problems each) |
| Help guides | 7 |
| Static SEO URLs in sitemap | 34 |

Evidence was collected in **December 2026** from public India sources using [Mindcase](https://mindcase.co) APIs and analysed into problem briefs. Quotes are lightly trimmed and linked back to the original post. Evidence shows a problem is real and repeated; it does **not** guarantee a business. Verify sources and test demand before building.

## What's in this repo

- **The full live website source** — hand-written vanilla HTML/CSS/JS single-page app (`public/index.html`, `public/app.js`, `public/styles.css`) with the feed, problem detail views, matcher, saved ideas and Mindcase badge integration.
- **The problem dataset** — `public/data/problems.json` with all 20 India-first problem briefs, stats, evidence links, personas, skills, search terms and build plans.
- **Static SEO/GEO generator** — `scripts/build-seo-pages.js` reads the dataset + guides and generates:
  - 20 crawlable problem pages (`public/problems/<id>.html`)
  - `/problems` hub, `/guides` hub, 7 guide pages (`public/guides/<slug>.html`)
  - `/startup-problems-india` answer page targeting "what problem should I solve in India"
  - `/about` entity & independence page
  - `/privacy` policy page, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`
  - JSON-LD (WebSite, Organization, Article, FAQPage, ItemList, BreadcrumbList) and the homepage JSON-LD block between `SEO-JSONLD:START/END`
- **7 help guides** — `scripts/guides-data.js` with practical escalation paths, official links, do's/don'ts and FAQs.
- **Data pipeline scripts** — `scripts/mc.mjs`, `scripts/harvest.mjs`, `scripts/shortlist.mjs`, `scripts/problems.mjs` for collecting public evidence via Mindcase APIs and building the dataset.
- **SEO/distribution helpers** — `scripts/indexnow.js` (Bing/Yandex IndexNow submission), `public/robots.txt` (explicit allow rules for AI crawlers), `KEYWORD-RESEARCH.md`, `SEO-PLAN.md`.

## Tech stack

- **Frontend:** static HTML + CSS + vanilla JavaScript (hash-routed SPA, no framework, no build step)
- **Generator:** Node.js (no npm dependencies required for the SEO build)
- **Hosting:** Firebase Hosting (clean URLs, SPA rewrites, cache headers)
- **Analytics / monetisation (optional):** Google Analytics 4 and Google AdSense, both loaded only via public IDs in the page head
- **AI/search discoverability:** static HTML per problem, JSON-LD schema, `llms.txt` / `llms-full.txt`, sitemap, IndexNow, AI-crawler allow rules

## Run locally

Requires **Node.js 18+** and Python 3 only if you want to run the image/social scripts.

```bash
# 1. Clone
git clone https://github.com/Umraz151/problemhunt-india.git
cd problemhunt-india

# 2. Serve the static site locally (no install needed)
node scripts/serve-local.js 4174
# open http://127.0.0.1:4174/

# 3. Regenerate all SEO pages, guides, sitemap, llms.txt and homepage JSON-LD
node scripts/build-seo-pages.js
```

The site itself has no build step. `scripts/build-seo-pages.js` writes static HTML into `public/`; deploy that folder with any static host.

### Re-running the evidence pipeline (optional)

The raw API responses are not committed (`data/raw/` is ignored) because they are platform data. To collect fresh evidence yourself:

```bash
cp .env.example .env
# add your own MINDCASE_API_KEY (required) and GEMINI_API_KEY (optional)
node scripts/mc.mjs balance
node scripts/harvest.mjs <group>
node scripts/shortlist.mjs
node scripts/problems.mjs
```

Never commit `.env`. `.gitignore` blocks `.env`, `.env.*` (except `.env.example`), `.firebase/`, `data/raw/`, logs and local caches.

## Deploying your own copy

1. Create your own Firebase project and Hosting site, then update `.firebaserc` / `firebase.json` (`target`).
2. Replace the site URL and IDs in `scripts/build-seo-pages.js`: `BASE`, `GA_ID`, `ADSENSE_ID` (or remove them if you don't use GA/AdSense), and update `public/index.html`, `public/share.html`, `public/privacy.html` (generated), `public/ads.txt` and `scripts/indexnow.js` with your own values.
3. Rebuild and deploy:

```bash
node scripts/build-seo-pages.js
firebase deploy --only hosting
node scripts/indexnow.js   # after changing HOST/KEY in scripts/indexnow.js
```

Live site (reference deployment): https://problemhunt-in.web.app/

## Project structure

```text
problemhunt/
├─ public/                     # Everything deployed to Firebase Hosting
│  ├─ index.html               # SPA shell + homepage
│  ├─ app.js / styles.css      # SPA logic + styles
│  ├─ share.html               # Share page
│  ├─ data/problems.json       # 20 problem dataset (public)
│  ├─ problems.html            # Generated hub (20 problem cards)
│  ├─ problems/<id>.html       # Generated problem pages (20)
│  ├─ guides.html              # Generated guides hub
│  ├─ guides/<slug>.html       # Generated help guides (7)
│  ├─ startup-problems-india.html  # Generated answer page ("what problem should I solve?")
│  ├─ about.html / privacy.html    # Generated about + privacy
│  ├─ llms.txt / llms-full.txt # AI crawler summaries (generated)
│  ├─ sitemap.xml / robots.txt / ads.txt
│  └─ ui-shots/                # Real site screenshots used in docs
├─ scripts/
│  ├─ build-seo-pages.js       # Static SEO/GEO generator (main script)
│  ├─ guides-data.js           # 7 India help guides content
│  ├─ mc.mjs / harvest.mjs / shortlist.mjs / problems.mjs  # Evidence pipeline
│  ├─ indexnow.js              # IndexNow submission
│  ├─ serve-local.js           # Local static server (mimics Firebase cleanUrls)
│  └─ ...                      # Screenshot/social automation helpers
├─ data/                       # Evidence index, ledger, schemas (raw cache ignored)
├─ firebase.json / .firebaserc
├─ KEYWORD-RESEARCH.md         # Google Trends / competitor / AI-search research
├─ SEO-PLAN.md                 # SEO plan & audit notes
├─ LICENSE                     # MIT
└─ .env.example                # Required env variable names only
```

## Contributing

Contributions are welcome — especially **new evidence-backed India problems**, **broken source links**, **guide corrections**, and **accessibility or SEO fixes**.

**Evidence rules (important):**
- Every new claim, quote or stat must come from a real, public, linkable source. No fake reviews, fake numbers, fake proof, bots or paid/rewarded engagement.
- Keep quotes short and lightly trimmed; always link the original post/article/job listing.
- Explain **who suffers**, **why now**, **the market gap** and **what to build**.
- If you add or edit a problem, update `public/data/problems.json` (or the pipeline) and run `node scripts/build-seo-pages.js`.
- Help guides are general information, not legal or financial advice; check official rules and links before changing steps or phone numbers/portals.

Open an issue using the templates in `.github/ISSUE_TEMPLATE/`, or send a PR. For security or privacy requests, email **mohammedumraz019@gmail.com**.

## License

[MIT](LICENSE) © 2027 Mohammed Umraz Ansari — covers the site code, build scripts, original guide text, documentation and the curated problem dataset.

Notes:
- Third-party quotes, reviews, job posts and news snippets remain the property of their original authors/platforms. They are included for commentary and evidence with links to the original sources; verify and respect each platform's terms if you reuse them.
- The **ProblemHunt India** name, logo and live domain/branding are not licensed for impersonation or to suggest affiliation or endorsement. If you deploy a copy, use your own name and domain, and keep the independence notice accurate.
- The software is provided "as is", without warranty of any kind. See `LICENSE`.
