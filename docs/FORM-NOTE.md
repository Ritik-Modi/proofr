# Tally form note: database and founder-email approach

Paste the block below into the form field. Keep it under 180 words (it is about 160).

---

I built a database of 34 early-stage Indian startups (71 founders, 112 sourced past roles and degrees) that I'd want to join as a TypeScript/Next.js engineer, scored on stack, domain, hiring signal, momentum and location (73 candidates, all scores in selection.csv). Sources are individual YC company pages (allowed by robots.txt, fetched slowly), startups' own about pages, 4 funding articles and the GitHub API. Nothing comes from LinkedIn, Crunchbase or paid databases, and every fact has a source URL.

Emails come from a waterfall: published address, name patterns with Indian-name handling, corroboration, MX/provider check, optional self-hosted SMTP check, then a confidence score. On the sample: 566 candidates, 34/34 domains with MX (94% Google Workspace), 0 published, so all 71 are honest "guesses". Nothing is verified beyond MX: SMTP probing needs port 25, and I never contact founders.

Cost per 1,000 founders (estimates, 6 Dec 2026): $0 for pattern + MX, ~$6–10 self-hosted, ~$10–17 for the waterfall with a paid verifier only for unknowns.

---

## Optional: beyond the product

Replace guessing with consent: let founders opt in ("open to hearing from builders") with a preferred address and a weekly cap. Rank warm paths (alumni, communities, GitHub overlap) above cold ones. Track replies through the user's own Gmail (OAuth), feed bounces back to tune pattern priors, and learn ranking weights from reply rate per reason type while keeping the reasons evidence-only. Cap sends per day so quality beats volume. Full detail is in the Methodology Doc.
