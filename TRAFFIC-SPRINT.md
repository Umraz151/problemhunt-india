# ProblemHunt Traffic Sprint — 31 Dec 2026 to Sun 3 Jan 2027

Goal: **300+ real visits by Sunday 3 Jan 2027, 23:59 IST** — using search/SEO and other non-social channels (daily social posting continues separately).

## Honest status (31 Dec 2026, ~22:30 IST)

- **Google indexed pages: 0** (URL Inspection says “URL is not on Google / URL is unknown to Google”).
- **GSC sitemap:** submitted 31 Dec; still shows “Couldn't fetch” / 0 discovered pages. Googlebot fetch test returns 200 XML, so the sitemap is reachable — Google just has not processed it yet. Re-submitted 31 Dec ~22:20 IST.
- **Request indexing:** daily quota already exceeded on 31 Dec (resets tomorrow).
- **Bing:** IndexNow accepted 31 URLs (HTTP 200). Bing Webmaster sign-in could not be completed in the in-app browser; not critical because IndexNow + sitemap cover Bing.
- **GA4 (G-NT3G9YZ8KY):** working. Realtime showed 5 active users in last 30 min at ~22:10 IST — these are mostly our own tests/checks, not organic visitors. GA4 property was created 31 Dec ~21:00, so earlier traffic is not in GA.
- **Medium:** article published 31 Dec:
  https://medium.com/@mohammedumraz019/your-refund-is-stuck-heres-the-exact-escalation-path-india-80a5f84b015c
  Links to all 5 initial guides + /problems + /guides.
- **Reality check:** 300 organic visits in 3 days for a brand-new site with 0 indexed pages **cannot be guaranteed**. Indexing usually takes days to weeks. This plan maximises the chance and adds real referral channels; do not use bots/fake traffic (also disqualifies Mindcase).

## What is live now (31 URLs in sitemap)

- `/` home, `/problems` hub, 20 × `/problems/<id>`, `/guides` hub, 7 × `/guides/<slug>`, `/share`
- 7 help guides (plain-English checklists, FAQs, real evidence from the matching problem):
  1. `/guides/zepto-blinkit-swiggy-zomato-refund-not-received`
  2. `/guides/irctc-tatkal-money-deducted-ticket-not-booked`
  3. `/guides/upi-fraud-complaint-1930-cyber-crime`
  4. `/guides/health-insurance-claim-rejected-what-to-do`
  5. `/guides/makemytrip-refund-not-received-prepaid-hotel`
  6. `/guides/landlord-not-returning-security-deposit`
  7. `/guides/gst-filing-for-small-business-india`
- Daily post automation calendar (`DAILY-CALENDAR.json`) now points Jan 1+ posts to static `/problems/<id>` pages instead of `/#/p/<id>` so previews and links are crawlable.
- Main website UI is unchanged (only new separate SEO/guide pages + hidden head tags + footer link added earlier).

## Where to track visits (real numbers only)

- **GA4 realtime (live visitors now):**
  https://analytics.google.com/analytics/web/#/a410508499p572077146/reports/realtime
- **GA4 home / reports (last 7 days):**
  https://analytics.google.com/analytics/web/#/a410508499p572077146/reports/intelligenthome
- **Google Search Console (queries, clicks, impressions, indexing):**
  https://search.google.com/search-console?resource_id=https%3A%2F%2Fproblemhunt-in.web.app%2F
  - Sitemaps: https://search.google.com/search-console/sitemaps?resource_id=https%3A%2F%2Fproblemhunt-in.web.app%2F
- **Medium stats (views/reads):** Medium → Stats
- Note: GA4 counts page views on static problem/guide pages and the SPA homepage. Open the site once yourself to verify; don't spam-refresh (it inflates numbers and is not real traffic).

## Daily checklist (Fri 1 Jan – Sun 3 Jan)

### Every morning (~10 min)
1. Open GSC → Sitemaps. If still “Couldn't fetch”, remove + resubmit `sitemap.xml`; check Googlebot fetch is 200.
2. Open GSC → URL Inspection → Request indexing for up to 10 priority URLs (quota resets daily). Start with:
   - `https://problemhunt-in.web.app/`
   - `https://problemhunt-in.web.app/problems`
   - `https://problemhunt-in.web.app/guides`
   - `https://problemhunt-in.web.app/guides/zepto-blinkit-swiggy-zomato-refund-not-received`
   - `https://problemhunt-in.web.app/guides/upi-fraud-complaint-1930-cyber-crime`
   - `https://problemhunt-in.web.app/guides/irctc-tatkal-money-deducted-ticket-not-booked`
   - `https://problemhunt-in.web.app/guides/health-insurance-claim-rejected-what-to-do`
   - `https://problemhunt-in.web.app/guides/landlord-not-returning-security-deposit`
   - `https://problemhunt-in.web.app/problems/quick-commerce-refund-hell`
   - `https://problemhunt-in.web.app/problems/upi-fraud-recovery`
3. Check GSC → Performance → Queries/Pages for first impressions/clicks.
4. Log the day's numbers in `TRAFFIC-LOG.md`.

### Every evening (~5 min)
1. Check GA4 realtime and last-7-days users/views.
2. Check Medium stats for the article.
3. Note which page/link brought visits (GA4 → Reports → Acquisition → Traffic acquisition; GSC → Performance).

### Content/referral actions (genuine only, no spam)
- Share the **specific guide** that answers a real question in relevant communities/threads (Reddit/Quora/forums) only when it genuinely helps; don't drop links blindly.
- Ask friends/colleagues who actually have a stuck refund/fraud issue to use the guide — real users, not paid/fake clicks.
- Keep the daily social automation running (now linking static `/problems/<id>` pages).
- Optional next guides (after indexing starts): Swiggy/Zomato refund deep-dive, unpaid internship complaint, EV charging apartment rules, SMB back-office tools.

## Realistic channel math (3 days)

| Channel | Realistic range by Sun | Notes |
|---|---|---|
| Existing daily social posts (X, LinkedIn, Threads, Reddit, Discord, Slack) | 10–80 visits | Depends on reach/engagement; static links may improve click previews |
| Medium article + profile | 5–30 visits | Slow burn; Medium SEO can kick in later |
| Google organic search | 0–30 visits | New site, 0 indexed today; indexing likely takes days–weeks |
| Bing/Yandex via IndexNow | 0–10 visits | Fast indexing possible but small search share in India |
| Direct shares / word of mouth | 5–30 visits | Real people with the problem |
| **Total (no paid ads)** | **~20–180 visits** | 300 is possible only with strong social reach or paid traffic |

## Google Ads vs AdSense (plain English)

- **Google Ads = paid traffic, costs money, does NOT earn money.** Needs billing/card + budget. Paid visits are not “earned” organic traffic; **paid sign-ups can disqualify ProblemHunt from Mindcase** (“paid or rewarded sign-ups don't count”). Don't run ads to Mindcase-counted actions unless you accept that risk.
- **Google AdSense = ad revenue, not traffic.** AdSense account exists (`pub-3316820370145386`) but onboarding needs your **payment/tax/address details**, adding the site + code, and Google review (usually days–weeks). Payout threshold is $100. **Earning by Sunday is not realistic.**
- If you want either, tell me your budget/decision; I can guide the setup. AdSense also needs a privacy policy page before approval.

## What only you can do

1. Keep posting daily on social (automation handles the calendar; static links now used).
2. If you want paid traffic: decide a small daily budget (e.g., ₹100–200/day) and accept Mindcase paid-signup risk; complete Google Ads billing.
3. If you want ad earnings later: complete AdSense payment/tax details; I can add privacy policy + connect the site code.
4. Share the relevant guide with real people who have that problem (not fake clicks).

## Rebuild command (after any content/guide change)

```powershell
cd C:\Users\Umraz_Ansari\problemhunt
node scripts/build-seo-pages.js
firebase deploy --only hosting:problemhunt-in --project mywebsite-3f8b1 --non-interactive
node scripts/indexnow.js
```
