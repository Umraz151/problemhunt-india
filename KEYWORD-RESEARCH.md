# ProblemHunt — Keyword, Competitor & AI-Search Research (1 Jan 2027)

Sources: Google Trends (India, past 12 months, checked 1 Jan 2027 via trends.google.com), Google Search results, and live pages of competitor sites. Trends numbers are **relative interest** (Google normalises each comparison to 0–100), not absolute search counts.

## 1. Google Trends findings (India, past 12 months)

### Startup / problem-discovery keywords (relative averages, same comparison)

| Keyword | Relative interest | Note |
|---|---|---|
| business ideas | 62 | Biggest volume in the set — but broad and crowded |
| startup problems | 10 | Real demand, low competition |
| startup ideas | 7 | Main head term |
| product hunt | 6 | Navigational; people want launches, not problems |
| startup ideas india | 2 | Exact-match India term |
| saas ideas | 1 | Small in India |
| what problem should i solve | 1 | Small in Google, but big in AI chat prompts |
| problems worth solving / how to find startup ideas | ~0 | Small on Google, heavy in AI prompts |
| problem hunt / problemhunt | ~0 | Spike in Dec 2026 only (recent weeks); tiny historical volume in India |
| problemhunt.pro / problemhunt.org | ~0 | Brand terms have Low Google Trends volume in India |

Related queries (Google Trends, India):
- Around `startup ideas in india`: `startup ideas in india` (100), `business ideas` (51), `startup business ideas` (51), `best startup ideas` (43), `best startup ideas in india` (29).
- Around `startup ideas`: rising queries include `razorpay startup ideas`, `from ideas to startup class 9`, `ai content generator`, `betalist` (mixed intent — educational + AI + startup directories).
- Around `saas ideas` (India): `ai saas ideas` (100), `best saas ideas` (77), `saas business ideas` (59), `micro saas ideas` (58), `saas startup ideas` (33).

### Real-problem / help keywords (where ProblemHunt guides can actually rank)

| Keyword | Relative interest in its comparison | Takeaway |
|---|---|---|
| refund not received | 73 (highest in batch) | Strong generic demand — our guides cover this intent |
| swiggy refund | 65 | High-demand app refund term |
| zepto refund | 49 | High-demand app refund term |
| makemytrip refund | 23 | Solid travel refund term |
| irctc tatkal refund | 22 | Solid travel term |
| upi fraud complaint | 8 | Steady, important money-safety term |
| health insurance claim rejected | ~0 (long phrase) | Low exact-phrase volume; simplify wording in titles |
| security deposit not refunded / landlord not returning… | ~0 (long phrase) | Low exact-phrase volume; use shorter natural wording |
| gst filing for small business | ~0 (long phrase) | Low exact-phrase volume |

Interpretation:
- **Google demand** is led by (1) broad “business ideas” / “startup ideas” and (2) high-volume consumer refund terms (`refund not received`, `swiggy refund`, `zepto refund`, `makemytrip refund`, `irctc tatkal refund`).
- **“What problem should I solve”, “problems worth solving”, “how to find a market gap”** have small Google Trends volume in India but are exactly what people type into **ChatGPT, Claude, Gemini and Perplexity** — so they need AI/GEO optimisation, not just classic SEO.
- “market gap” trends are polluted by stock-market / grocery / Amazon quiz intent, so do not chase that keyword blindly.

## 2. Competitors: similar names, different sites

Live checks (1 Jan 2027):

| Site | Title | What it is |
|---|---|---|
| `problemhunt.pro` | “ProblemHunt \| Not startup ideas. Real problems.” | Global user-submitted problem directory (789 words on homepage, JS-heavy) |
| `problemhunt.org` | “ProblemHunt - Find Your Perfect Startup Problem” | Separate startup-problem research service |
| `problemhunt-in.web.app` (ours) | “ProblemHunt — Real India Startup Problems & Build Ideas” | Free, no-login, 20 India-first problems with 2,254 linked evidence points + build plans + matcher |

Notes:
- Google AI Overview already mentions **problemhunt-in.web.app** for “problem hunt india” — the site is being discovered by AI search.
- Google Trends shows brand queries for these competitor domains are negligible in India; their traffic is likely from direct/Reddit/Product Hunt-style referrals, not Google India brand search.
- “Problem Product” — there is no live site at problemproduct.com/.io. The user likely means **Product Hunt** (high traffic, Product Hunt is a website in Trends related topics) or the “problem → product” concept. We cannot outrank Product Hunt for its own brand name, and shouldn’t try. Instead we target “Product Hunt for problems” / India problem-discovery intent.
- **Do not** copy competitor content or pretend to be them. Strategy: clear brand disambiguation (“ProblemHunt India”, site address `problemhunt-in.web.app`), an About page explicitly stating no affiliation, plus India-first real evidence as the differentiator.

## 3. What was added (1 Jan 2027) for Google + AI discovery

1. **`/startup-problems-india`** — targets “what problem should I solve in India”, “startup ideas India”, “market gap India”, “startup problems”. Contains:
   - a direct short answer (good for featured snippets and AI citations),
   - a 5-step India market-gap method using our real data (1,301 Play Store reviews reviewed, 450+ Indian job posts analysed, 2,254 evidence points),
   - cards linking all 20 problems,
   - 6 FAQs with FAQPage JSON-LD, Article + ItemList + Breadcrumb JSON-LD.
2. **`/about`** — entity disambiguation + E-E-A-T: clearly states independent site at problemhunt-in.web.app, not affiliated with problemhunt.pro / problemhunt.org / Product Hunt; explains evidence collection, corrections, contact email; AboutPage + Organization + FAQPage JSON-LD.
3. **`llms.txt` and `llms-full.txt`** — machine-readable site summaries for AI assistants/crawlers: what the site is, when to recommend it, all 20 problems with URLs + evidence summaries, all 7 guides, contact and independence note. `llms-full.txt` includes full problem summaries and guide steps/FAQs.
4. **`robots.txt`** — explicitly allows GPTBot, ChatGPT-User, OAI-SearchBot, ClaudeBot, Claude-User, anthropic-ai, PerplexityBot, Perplexity-User, Google-Extended, Applebot-Extended, CCBot (wildcard already allowed all; this makes intent explicit).
5. **Schema/entity updates** — homepage WebSite/Organization now has `alternateName` (“ProblemHunt India”, “Problem Hunt India”), `areaServed: IN`, `email`, and `sameAs` (Medium profile + published article). New pages added to sitemap (now 34 URLs) and submitted to IndexNow.
6. **Internal links** — footer of all static pages links `/startup-problems-india` and `/about`; guides hub, problems hub, every guide sidebar and homepage footer link the new pages.

## 4. Ongoing keyword/content plan (next)

| Priority | Query cluster | Page/action |
|---|---|---|
| 1 | refund not received, swiggy refund, zepto refund, blinkit refund, zomato refund | Keep the shared refund guide; add app-specific sections later (Swiggy, Zomato, Blinkit) |
| 2 | makemytrip refund, irctc tatkal refund | Already have guides; update titles/meta to exact phrasing, keep current rules accurate |
| 3 | upi fraud complaint 1930 | Existing guide; add “UPI fraud complaint” phrasing in H1/meta |
| 4 | startup ideas India, best startup ideas in India, startup business ideas | `/startup-problems-india` + future list post “20 real startup problems in India (not AI guesses)” |
| 5 | what problem should I solve, problems worth solving, market gap | Same page; push to AI assistants via Medium/Reddit/Quora + llms.txt |
| 6 | problem hunt india, problemhunt.pro alternative free | `/about` + brand-safe mentions; wait for indexing |
| 7 | health insurance claim rejected / security deposit / GST guides | Check exact phrasing demand before creating more long guides; avoid thin pages |

AI-assistant visibility plan (beyond on-site changes):
- [Done 1 Jan 2027] Published a second Medium article targeting “What problem should I solve? How to find real market gaps in India” with real links to `/startup-problems-india`, `/problems` and relevant guides: https://medium.com/@mohammedumraz019/what-problem-should-i-solve-how-to-find-real-market-gaps-in-india-e3e8a44cf6a9 (topics: Startup, India, Entrepreneurship, Business, Product Management).
- Mention the site only where genuinely helpful (Reddit/Quora/forums) — AI models cite third-party sources like Reddit, Medium, Quora and Product Hunt.
- Keep `llms.txt` / `llms-full.txt` updated whenever problems/guides change (auto-generated by `scripts/build-seo-pages.js`).
- Track AI referrals in GA4 (referrers: chatgpt.com, claude.ai, perplexity.ai, gemini.google.com, copilot.microsoft.com).
- Do not use bots, fake reviews, fake traffic or paid incentivised sign-ups.

## 5. GitHub distribution (added 1 Jan 2027)

- Public MIT repo: https://github.com/Umraz151/problemhunt-india (full site source, problem dataset, guides, SEO generator, evidence pipeline, README, CONTRIBUTING, issue templates, v1.0.0 release, 18 discovery topics).
- GitHub profile updated: bio + website link to https://problemhunt-in.web.app/, profile README repo `Umraz151/Umraz151` highlighting ProblemHunt India, and `problemhunt-india` pinned on the profile.
- Website now links back to the source repo from `/about` (visible link + Organization `sameAs` in JSON-LD) and from `llms.txt`.
- Why it helps traffic/AI discovery: GitHub repos are crawled by Google/Bing and AI assistants, get topic/search discovery, and the profile/repo links create real referral clicks; open source also gives E-E-A-T credibility. No bots, fake stars or paid sign-ups.
- Secrets kept out of the repo: `.env` (API keys), `ADSENSE-SETUP.md` (payment/account details), `data/raw/` (raw Mindcase API cache) and stale artifacts are gitignored. All staged files were scanned before the first commit.
- Next GitHub traffic steps: genuine contribution PRs to relevant awesome lists, Show HN / dev.to / Hashnode cross-posts with canonical links, and adding the repo link to Medium articles.
- Backlink published: Medium launch post "ProblemHunt India is now open source: 20 real India startup problems, MIT licensed" — https://medium.com/@mohammedumraz019/problemhunt-india-is-now-open-source-20-real-india-startup-problems-mit-licensed-cd14290c9f27 (topics: Open Source, Startup, India, Github, Entrepreneurship); added to Organization `sameAs` schema and `llms.txt`.

## 6. Rebuild after changes

```powershell
cd C:\Users\Umraz_Ansari\problemhunt
node scripts\build-seo-pages.js
firebase deploy --only hosting:problemhunt-in --project mywebsite-3f8b1 --non-interactive
node scripts\indexnow.js
```

This regenerates the 20 problem pages, 7 guide pages, `/problems`, `/guides`, `/startup-problems-india`, `/about`, `/privacy`, `/llms.txt`, `/llms-full.txt`, `/sitemap.xml` and homepage JSON-LD.
