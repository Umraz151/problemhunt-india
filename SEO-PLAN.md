# ProblemHunt SEO Plan & Audit (31 Dec 2026)

Live site: https://problemhunt-in.web.app/
Rule followed: **the existing site design, content and features are unchanged.** Only SEO work was added (meta tags, crawlable problem pages, sitemap, structured data, Google Analytics, Google Search Console, and one small "All problems" link in the footer).

---

## 1. What was done

| SEO item | Before | After |
|---|---|---|
| Homepage title | 81 characters (cut in Google) | 59 characters: `ProblemHunt — Real India Startup Problems & Build Ideas` |
| Homepage meta description | 183 characters | 153 characters, clear and clickable |
| Unique titles / descriptions | Only 2 pages | All 23 pages have their own title, description and canonical URL |
| Crawlable problem pages | None (hash-only SPA: `/#/p/...`) | **20 static pages** at `/problems/<slug>` + hub at `/problems` (clean URLs, public content without JavaScript) |
| Sitemap | 2 URLs | **23 URLs** (home, `/problems`, `/share`, 20 problem pages), `lastmod` 2026-12-31 |
| robots.txt | Valid (`Allow: /` + sitemap) | Kept as is (already correct) |
| Structured data (JSON-LD) | Minimal `WebSite` only | Home: `WebSite` + `Organization` + `WebPage` + `ItemList` (all 20 problems). Each problem page: `Article` + `BreadcrumbList`. Hub: `CollectionPage` + `ItemList` + `BreadcrumbList`. Share: `WebPage`. All parse as valid JSON |
| Social preview tags | Basic OG + Twitter tags | Kept + added `og:locale=en_IN`, `og:image:width=1200`, `og:image:height=630`, `og:image:alt`, `twitter:image:alt` on home, share and static pages |
| Internal links | SPA hash links only | Static pages link to home, `/problems`, match page, all 20 problems in footer, related problems and app detail routes. Homepage footer has one new "All problems" link |
| Homepage HTML language | `en` | `en-IN` |
| Google Analytics | None | GA4 property **ProblemHunt**, web stream **ProblemHunt Website** (`https://problemhunt-in.web.app`), Measurement ID **G-NT3G9YZ8KY**, installed on homepage, `/share`, `/problems` and all 20 problem pages |
| Google Search Console | Not set up | Property `https://problemhunt-in.web.app/` **verified** (HTML meta tag + verification file kept). Sitemap submitted |
| Mindcase badge | Live | Still live on home and every static page (static problem pages count one main action on load, same as opening a problem detail in the app) |

Static pages are **generated from the real `public/data/problems.json`** — same evidence, quotes, stats, who suffers, why now, problem, gap and build plan. No fake reviews, numbers, proof or AI filler was added.

Rebuild pages any time with:

```powershell
cd C:\Users\Umraz_Ansari\problemhunt
node scripts\build-seo-pages.js
firebase deploy --only hosting:problemhunt-in --project mywebsite-3f8b1 --non-interactive
```

---

## 2. Audit (before → after)

### Titles, descriptions, headings, URLs
- Every page has one `<h1>` and a unique `<title>`, meta description and canonical URL.
- Problem page titles are keyword-focused (e.g. "Ola & Rapido fare problem: startup idea", "IRCTC Tatkal booking problem: startup idea", "UPI fraud recovery problem: startup idea") while the visible `<h1>` keeps the full real headline.
- Static URLs: `/problems/quick-commerce-refund-hell`, `/problems/irctc-tatkal-race`, etc. Old `/#/p/...` links still work.

### Sitemap & robots.txt
- `/sitemap.xml` lists all 23 pages with final clean URLs, verified live: 23/23 return 200 with title, JSON-LD and GA tag.
- `/robots.txt` allows all and points to the sitemap.
- Googlebot user-agent checks on `/problems` and `/sitemap.xml` return 200.

### Structured data
- Validated by parsing every JSON-LD block on all 23 pages (0 errors).
- Homepage `ItemList` gives Google a machine-readable list of all 20 problem URLs.
- Each problem page has `Article` + `BreadcrumbList` with real `datePublished` (2026-12-28) and `dateModified`.

### Social preview
- `og.png` is 1200×630; width/height/alt + `en_IN` locale added so WhatsApp, X and LinkedIn show a clean card.

### Mobile view
- Checked 1440, 1024, 768 and 375 px on home, `/problems` and problem pages: **no horizontal overflow**, no console errors.
- Existing layout checks still pass: hero 55/45 grid with 48 px gap, cards 3/2/1 columns with 24 px gap, subgrid alignment, no `% match` badge, match form 3 cards, hero interactive stack cycles all 20 problems and wraps to 1/20.

### Page speed (live, mobile viewport 412×915, measured 31 Dec 2026)
| Page | FCP | LCP | CLS | Resources |
|---|---|---|---|---|
| Home (`/`) | ~1.1 s | ~1.6 s | 0 | 11 (~65 KB transfer) |
| `/problems` | ~0.56 s | ~0.56 s | 0.013 | 7 |
| `/problems/quick-commerce-refund-hell` | ~0.53 s | ~0.53 s | 0 | 7 |

No new JS frameworks or heavy images. Static pages reuse the existing `/styles.css` and one small inline GA tag.

### Readability (simple-English check)
- Homepage hero: Flesch reading ease ~75, grade ~7.9 (easy).
- `/problems` intro: Flesch ~82, grade ~5.7 (very easy).
- Problem detail pages: ~grade 12 because they include long real user quotes + legal/finance terms; quotes are kept word-for-word for trust. Headings and build steps are short and clear.

### Google Search Console & Analytics status
- **GSC property**: verified on 31 Dec 2026 for `mohammedumraz019@gmail.com`.
- **Sitemap**: submitted successfully (`Sitemap submitted successfully`). Immediately after submit GSC showed the usual transient "Couldn't fetch" with 0 discovered pages; live fetch as Googlebot returns 200 XML. Google usually updates this within a few hours/days — recheck Search Console → Sitemaps.
- **GA4**: property + web stream created; Measurement ID `G-NT3G9YZ8KY` live. Tested in a real Chrome browser: `page_view` sent to `google-analytics.com/g/collect` for `G-NT3G9YZ8KY` and returned HTTP 204 on home and a static problem page. GA reports can take a few minutes to show the first realtime data.

---

## 3. Real search keywords (from the 20 problems' `searchTerms`)

Grouped by category — these are the actual phrases people search when they have the problem:

**Consumer apps & refunds**
- zepto refund, blinkit expired product, swiggy refund not received, zomato missing item, promo code refund
- ola extra fare, rapido driver refused, ola cancellation fee refund, ola postpaid problem

**Travel & tickets**
- irctc tatkal, tatkal booking failed, irctc server down, tatkal agent, irctc refund failed payment
- makemytrip hotel booking cancelled, makemytrip refund not received, makemytrip hotel closed, booking denied hotel

**Health & care**
- practo appointment doctor not available, practo refund, doctor not available clinic, practo lab test pickup
- lab report not received, wrong blood test, agilus diagnostics complaint, practo lab test refund, home collection report delay
- old age home near me, elder care india, caretaker for parents, nri parents care, home nursing

**Housing & societies**
- pg deposit not refunded, pg fraud mumbai, pg fake photos, pg advance not returned
- ev charging apartment, ev charger society, rwa ev charging, home ev charging india
- security deposit not refunded, landlord deposit deduction, rent agreement 11 months, deposit dispute india

**Local services**
- garage overcharging, car service bill high, brake sensor price, garage challan, car repair price check
- laundry near me, dry cleaner lost saree, laundry late delivery, clothes missing laundry
- gym fake reviews, gym annual membership refund, gym near me, gym AC not working

**Small business ops**
- data entry jobs, back office executive, tally operator, invoice automation, excel dashboard freelance
- telecaller jobs, whatsapp automation, admission counsellor, missed calls leads, whatsapp business api
- gst filing small business, part time accountant, tally operator, gst accountant, gstr-1

**Careers & internships**
- video editing internship, social media internship, reels editor, local business marketing
- unpaid internship, internship stipend, isro unpaid internship, internship review

**Money, fraud & insurance**
- upi fraud refund, 1930 complaint, money deducted upi, cyber crime complaint, upi fraud recovery
- health insurance claim rejected, cashless claim rejected, insurance claim appeal, ombudsman insurance, claim settlement ratio

**High-intent head terms to target:** `startup ideas India`, `problems worth solving India`, `business ideas from real problems`, `India consumer complaints startup`, `problem discovery India`.

---

## 4. Page / blog ideas (only write if genuinely useful)

Each of the 20 static problem pages is already a ranking page for its long-tail keywords. Next, add short practical guides that answer the search intent and link to the matching problem page + matcher:

1. **How to get a Zepto/Blinkit/Swiggy/Zomato refund (step-by-step + escalation email)** → links to `/problems/quick-commerce-refund-hell`
2. **Ola/Rapido charging extra fare? How to complain and get a refund** → `/problems/cab-fare-cancellation-roulette`
3. **IRCTC Tatkal booking failed but money deducted — refund timeline & fix** → `/problems/irctc-tatkal-race`
4. **Doctor not available at clinic after Practo booking? Refund & complaint steps** → `/problems/healthcare-appointment-ghosting`
5. **Prepaid hotel cancelled by MakeMyTrip? How to get a full refund** → `/problems/prepaid-hotel-refund-trap`
6. **PG deposit not refunded? Police complaint, consumer forum & legal notice templates** → `/problems/pg-deposit-fraud`
7. **Garage overcharging for car service? Ask for a fair bill checklist** → `/problems/car-repair-overcharging`
8. **Lab report delayed or wrong blood test? How to complain and get a free retest** → `/problems/diagnostic-lab-report-chaos`
9. **Dry cleaner lost your saree/clothes? Compensation rules & complaint path** → `/problems/laundry-lost-damaged`
10. **Gym refusing annual membership refund? Consumer rights & step-by-step** → `/problems/gym-membership-gap`
11. **UPI fraud: how to file the 1930 complaint and recover money (checklist)** → `/problems/upi-fraud-recovery`
12. **Health insurance claim rejected? Appeal letter + IRDAI Ombudsman process** → `/problems/health-claim-rejection-appeal`
13. **NRI parents in India: elder care checklists & questions to ask a caretaker** → `/problems/elderly-care-india`
14. **EV charging in your apartment: RWA permission letter & rules in India** → `/problems/ev-charging-apartments`
15. **Landlord not returning security deposit? Rent agreement evidence checklist** → `/problems/rent-deposit-dispute`
16. **GST filing for small businesses: when to hire a part-time accountant vs software** → `/problems/gst-tally-micro-smb`
17. **WhatsApp lead leak calculator: how much do missed calls cost your business?** → `/problems/telecalling-whatsapp-lead-leak`
18. **Unpaid internship rules in India: when is it legal and how to negotiate a stipend** → `/problems/unpaid-internship-trap`
19. **20 real startup ideas in India for 2026 (backed by real complaints, not ChatGPT guesses)** → links to `/problems` hub
20. **How to validate a startup idea using Play Store reviews, job posts & Reddit** → links to homepage + matcher

Practical note: keep guides factual, short, with examples/sources. Do not publish AI-spun pages — Google's helpful-content system penalises thin mass content.

---

## 5. Checks run
- `node scripts/build-seo-pages.js` → 20 problem pages + hub + sitemap + homepage JSON-LD updated.
- JSON-LD validation across all 23 HTML pages: 0 errors, 0 duplicate titles/canonicals.
- Live check: 23/23 sitemap URLs return 200 with title, JSON-LD and GA tag.
- Layout check (`scripts/check-layout.js`): pass at 1440 / 1024 / 768 / 375, hero 55/45 + 48 px gap, cards 3/2/1 + 24 px gap, match results, no overflow.
- Match form check (`scripts/check-match-form.js`): pass (3 cards, options, submit button below).
- Hero stack probe (`scripts/probe-stack.js`): pass (20-problem cycle, swipe/keyboard, reduced-motion, wrap to 1/20, no errors).
- Static page check: no overflow at 4 widths, no console errors, GA + Mindcase badge loaded.
- GA live test: collect HTTP 204 on home and static problem page.
