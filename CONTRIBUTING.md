# Contributing to ProblemHunt India

Thanks for helping make ProblemHunt India more useful. The most valuable contributions are **real, verifiable evidence** and **clear fixes**.

## Ways to contribute

1. **Add a new India-first problem** with real public evidence (reviews, complaints, forums, job posts, news).
2. **Fix a broken source link** or a guide detail (rules, phone numbers, portals change).
3. **Improve accessibility, performance or SEO markup** without changing the visual design.
4. **Correct a factual error** in a problem brief or guide.

## Evidence rules

- Every quote, stat and claim must come from a **real, public, linkable source**.
- **No fake reviews, fake numbers, fake proof, bots, paid traffic, paid/rewarded sign-ups or spam.**
- Quotes must be short and lightly trimmed; link the original post/article/job listing. Do not paste large copyrighted blocks.
- Show **who suffers**, **why now**, **the market gap** and **what to build**.
- Don't copy other sites' content or pretend to be problemhunt.pro, problemhunt.org or Product Hunt.

## Making a change

1. Open an issue first for large changes (use the issue templates).
2. Edit content in `public/data/problems.json` or `scripts/guides-data.js`.
3. Rebuild and check locally:

```bash
node scripts/build-seo-pages.js
node scripts/serve-local.js 4174
# open http://127.0.0.1:4174/ and check the changed pages at desktop + mobile widths
```

4. Keep the existing design/hero/layout unchanged unless the change is specifically a design fix.
5. In your PR, describe what changed, the real sources you added, and screenshots for visual changes.

## Guides disclaimer

Help guides are general information, not legal or financial advice. Rules, fees, phone numbers and portals can change — check official links before acting, and update the "last updated" date by rebuilding.

## License

By contributing, you agree your contributions are licensed under the repository's [MIT License](LICENSE), and that third-party quotes/evidence remain subject to their original owners' rights.
