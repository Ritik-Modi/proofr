# Common Ground: Methodology

Ritik Modi · Proofr founding full-stack take-home · 7 Dec 2026

- Tool: [PLACEHOLDER: hosted URL, e.g. https://<project>.vercel.app]
- Code: [PLACEHOLDER: GitHub URL]. Setup steps are in the README.
- Time spent: [PLACEHOLDER: hours]

Every number in this doc comes from the repo or the local database it was built on: the seed file, the test run, or the measurements logged in `docs/NOTES.md` during the build.

## Approach

**The problem as I understood it.** Mapped helps finance people cold-email bankers by ranking contacts on shared background. The brief asks for the same loop for someone who wants to join an Indian startup: add your background, get a ranked list of founders with a reason for each, read a profile, review a short personal email and send it, then track what happened. Generic cold emails get ignored. An email gets read when it names something real you share with the founder. So I set one rule for the whole product: **every connection and every sentence must point back to a fact you confirmed and a public page anyone can open.** When there is nothing true to say, the tool says less.

**What I built.** Common Ground is one Next.js app with five steps and a database explorer:

1. `/start`: upload a CV (or try the fictional sample CV, or paste text), answer three questions, then confirm or edit the facts it read ("What we read"). Phone numbers and emails are removed before parsing. Only confirmed facts are used anywhere.
2. `/people`: 71 founders ranked for you, with connection chips and a one-line reason, plus filters.
3. Profile sheet and `/people/[id]`: company, experience, education, "What you have in common" with source links and the score breakdown, and founder email candidates with a confidence band.
4. `/drafts`: a three-pane editor (list, email, facts used) with **Send test to me**. The recipient is locked to your own address.
5. `/pipeline`: a board and a table with statuses, notes, next steps, a timeline and a 5-day follow-up rule.

`/data` shows every startup and founder with the source of each fact, plus the email-finding statistics.

**From brief to product.** I used Mapped's flow, wrote a plan (`docs/PLAN.md`) with every decision listed up front, and split it into 10 tasks (`docs/TASKS.md`). Each task was built and tested in its own coding-agent thread and left a handoff note for the next one. Three choices shaped the rest:

- Explainable rules over a black-box model for parsing, ranking and writing. They run free on any host, they are fast, and I can defend every line in a walkthrough.
- A small, sourced database over a big scraped one. The brief says a working approach on a real sample matters more, and the sources had to respect site terms.
- Safety built into the design. The send path has no way to reach a founder.

[PLACEHOLDER: 2 to 4 screenshots: /people with chips, /drafts with "Facts used", /pipeline board]

## Data sourcing

**Result:** 34 real startups and 71 founders. 25 startups have 2 founders, 6 have 3 and 3 have 1. The data holds 112 sourced past roles and degrees (75 jobs, 37 degrees), and 34 of the founders are technical. 31 startups are in Bengaluru and 1 each is in Delhi, Gurugram and Surat. Together they cover 11 sectors: AI 25, B2B SaaS 16, fintech 10, dev tools 5, consumer 5, and a few others. All were founded between 2019 and 2026. 32 are YC companies; Dodo Payments and Keploy are not. The dataset is `data/seed/startups.json` (45 distinct source URLs). Every candidate I scored is in `data/seed/selection.csv` (73 rows: 34 kept, 39 dropped, each with a reason).

**Sources and what their terms allow:**

| Source | What I took | What the terms allow, and how I stayed inside them | Requests |
|---|---|---|---|
| YC company pages (`ycombinator.com/companies/<slug>`) | Founder names, titles, short bios, city, team size, open jobs with skills, news headlines | robots.txt (checked 6 Dec) allows `/companies/<slug>` and disallows `/companies?*`. I opened individual pages only, one every 6 seconds, never the directory list or search pages. Bios are paraphrased to one sentence and linked. | 85 (65 found, 20 were 404s from slugs I guessed wrong). Used for 32 startups. |
| Startups' own about, team and blog pages | Founders and roles for Dodo Payments and Keploy | Their own publication. I checked each site's robots.txt before fetching. | 11, plus 8 status checks of likely about URLs |
| Funding news (TechCrunch x2, SiliconANGLE, Indian Startup News) | Stage for 4 startups, one founder's college, one previous company | Read and linked, no article text republished. I also checked Entrackr, Inc42 and YourStory robots.txt, but didn't need their articles. | 4 |
| GitHub REST API (org repo languages, unauthenticated) | Tech stack for 7 startups | Allowed within the 60 requests/hour limit. I only used orgs linked from the startup's page. I read no commit emails. | 11 orgs |
| LinkedIn, Wellfound, Crunchbase, Tracxn, Apollo, anything behind a login | Nothing | Their terms forbid scraping or automated collection. LinkedIn URLs inside YC's page data were dropped and are not stored. A test (`src/lib/seed/__tests__/startups-json.test.ts`) fails the build if a banned site appears in the seed. | 0 |

Discovery used about 14 web searches plus names I knew; results only decided which single page to open.

**What each fact rests on:** of the 112 past roles and degrees, 109 come from the founder's own bio on their YC page and 3 come from news articles. Each stores its `source_url`. Tech stack comes only from skills in the startup's own job posts or its public GitHub languages. 15 startups have no stack because neither source listed one. Stage is honest about unknowns: 7 come from a named round, 8 are pre-seed under a stated rule (YC batch in 2025 or 2026, 15 people or fewer, no later round mentioned), and 19 are unknown. The matcher treats unknown as "no signal", not as a mismatch.

**How I chose startups I'd want to work at.** Hard filters: India HQ or an Indian engineering team, founded 2019 or later, below Series B, a product company, named founders. I scored each candidate 0 to 2 on stack fit (TypeScript, React, Next.js, Node), domain (dev tools, AI, B2B SaaS, HR/career/edtech, fintech infra), founder-track signal (founding or early engineer roles, small team), momentum (funding or a YC batch in the last 18 months) and location (Bengaluru, remote India or Jaipur score 2). Fewer than 40 passed the hard filters, so I kept every one that scored 4 or more. That cleared my cut line of 30 with 34.

Drops were deliberate and are logged: acquired or late-stage (Dyte, DeepSource, Emergent), no page saying India (SigNoz, CodeAnt AI; some likely have Indian teams, but I won't claim it unsourced), inactive, founders not confirmable from an allowed page (Hoppscotch, Plane, Peerlist), and conflicting data.

**Privacy.** I store only professional facts the founder or company published, each with its source. No phone numbers, personal addresses, photos or government IDs. Each founder has an `opt_out` flag, which also deletes their email candidates. Founder data in India falls under the DPDP Act. Publicly available data the person made public has a carve-out, but a product at scale should not rely on that alone. That is why the Beyond section moves towards consent. (This is a risk flag, not legal advice.)

## Email-finding method

The method is a waterfall, cheapest step first (`src/lib/emailfind/`, run with `pnpm emails:find`):

1. **Published address.** If the founder's own address is printed on a page we sourced, use it with its source (confidence 90).
2. **Patterns** from the name and company domain, in prior order: `first@` 30, `first.last@` 25, `firstlast@` 15, `f.last@` 12, `flast@` 10, `first_last@` 8, `last@` 6, `first.l@` 5. Indian names are handled explicitly: honorifics dropped (Dr, Shri, CA), diacritics stripped, initials kept as initials ("A. Kumar" never becomes `aditya.kumar@`), single names get `first@` only, multi-part surnames use the last word plus a joined form, and transliteration variants (th/t, ee/i, v/w) are available but off by default. All of this is unit tested.
3. **Corroboration.** If anyone at the domain has a published address, that format is applied to the co-founders (+40). This is the biggest free boost.
4. **MX and provider** via `node:dns/promises`: no MX means no deliverable address. The provider (Google, Microsoft, Zoho, other) tells you how much an SMTP check would be worth.
5. **SMTP RCPT check** via self-hosted Reacher (MIT). Adapter only; it refuses any domain not on my own allowlist.
6. **Confidence score and band:** likely 80+, possible 50 to 79, guess below 50. The evidence list is stored and shown as a tooltip.

**Measured on the sample (6 Dec 2026, 14:34 IST, DNS only):**

| Measure | Value |
|---|---|
| Founders processed | 71 |
| Published addresses found | 0 (no page we sourced printed a founder or company address) |
| Domains with a corroborated format | 0 |
| Candidates generated | 566 (8.0 per founder) on 34 domains (2.1 founders per domain) |
| Domains with MX | 34 of 34 |
| Provider | Google Workspace 32 (94%), other 2 (GoDaddy, Amazon SES inbound), Microsoft 0, Zoho 0 |
| Best candidate per founder | `first@` at 40 (prior 30 + MX 10) |
| Bands | likely 0, possible 0, **guess 71**, no MX 0 |

**The honest reading:** nothing is verified beyond MX. Pattern + MX gives a ranked guess: it tells you which address to try first, and the tool labels it a guess. Corroboration or an SMTP answer is what turns a guess into "likely". One published address on a domain would lift that pattern to 75 ("possible") for every co-founder there. A deliverable SMTP answer on a non-catch-all domain adds 30. I did not run SMTP checks for two reasons. Probing needs outbound port 25, which Vercel, most clouds and home ISPs block, and it costs IP reputation. And the brief says not to contact founders, so I treated their mail servers as off limits too. The Google Workspace share is the useful finding: Google answers RCPT TO per address unless the admin set a catch-all, so a properly set-up VPS would get informative answers for most of this sample.

Guessed addresses are never a send target. The mail guard re-reads `email_candidates` on every send and refuses them. On the hosted demo every local part is masked on the server (`a****@domain`).

**Cost per 1,000 founders.** Inputs measured on this sample: 8.0 candidates per founder, about 480 domains per 1,000 founders, 100% MX, 0% published. The catch-all share is not measured, so the waterfall row uses an assumed 20 to 35%. Vendor prices are **estimates read from public pricing pages on 6 Dec 2026**. They change often, and the per-1,000 figures are pro-rata (you pay for the whole plan or pack). Hunter: $49/month for 2,000 credits, 1 credit per email found, 0.5 credit per verification. ZeroBounce: $39 for 2,000 validations (≈ $19.50 per 1,000). NeverBounce's page renders its prices with JavaScript, so I couldn't read a figure.

| Option | What it involves | Est. cost per 1,000 founders |
|---|---|---|
| Free (what I built and ran) | ≈ 480 MX lookups + 8,000 generated candidates: $0 compute. Curation of names, roles and domains at 3 to 5 min per founder ≈ 50 to 80 hours. | $0 cash. Time is the real cost (≈ ₹15k to ₹25k at ~₹300/hr). |
| Self-hosted (Reacher) | + VPS with port 25 open (~$5 to $7/month) + HELO domain (~$1). ≈ 480 catch-all probes + up to 8,000 RCPT probes (fewer if you stop at the first accepted address), throttled over a few days. | ≈ $6 to $10 + curation time |
| **Waterfall (what I'd run at scale)** | Self-hosted for everyone. A paid verifier only for the top candidate on catch-all or unknown domains: 200 to 350 checks at ≈ $19.50/1,000. | **≈ $10 to $17** (+ the $39 minimum ZeroBounce pack the first time) |
| Paid finder, for comparison (Hunter) | Up to 1,000 Email Finder credits. | ≈ $17 to $25 pro-rata ($34 to $49 for a month), and you still need curation to choose startups and founders |
| Paid verify-only, for comparison | Top candidate only: 1,000 checks. All 8 candidates: 8,000 checks. | ≈ $20 (top 1, ZeroBounce) to ≈ $156 (all 8). ≈ $7.50 to $60 on Hunter credits. |

At 8 candidates per founder, verifying every candidate with a paid service is the worst option. Verify the top one or two in prior order, or probe yourself and pay only for the unknowns. The biggest cost is people's time, not money: picking good startups and confirming founders takes hours that no email API saves.

## Matching and personalisation

**Ranking.** This is a weighted feature score with no ML (`src/lib/match/weights.ts`, total 100):

| Feature | Points | How it scores |
|---|---|---|
| Stack overlap | 30 | 30 × (items of their stack you know / their stack size). Stacks under 4 items count as 4, so a one-language stack can't give full points. |
| Sector | 20 | 15 for the first sector you listed that they work in, +5 for another |
| Shared education | 15 | Same institution 15. Different college in the same city 5. |
| Shared past employer | 10 | Same company, alias-normalised |
| Location | 10 | A city you want 10. Remote 7. |
| Stage | 10 | Their known stage is one you want 7. They publish engineering roles +3. |
| Technical founder | 5 | CTO-type founder for an engineering applicant |

I dropped plain Jaccard for stack overlap because it punishes people who list many skills. Missing data scores 0 and is never a penalty. That matters because 19 startups have no known stage and 15 publish no stack. Ties break on hiring signal, then on the newer founding year.

**Reasons that stay true.** Each feature returns evidence `{type, userFact, personFact, sourceUrl}`. The reason is built from the top two evidence items through fixed templates, with no free text: "Also worked at {company}", "Also studied at {institution}", "Builds with {skill} like you", "Works on {sector}, which you listed as an interest", "{Stage} stage, which you're looking for", "Based in {city}, where you want to work". When fewer than 8 points come from shared facts, the reason falls back to a neutral line taken only from the startup's record, such as "Fintech startup in Gurugram". It never says "you". Hiring and technical-founder points count in the score but are never phrased as something you share.

For the fictional sample CV ("Aarav Mehta": MNIT Jaipur, Razorpay and Pixelcraft Labs, TypeScript/Next.js; interests dev tools and AI; pre-seed or seed; Bengaluru or remote), the top five are:

| Rank | Founder | Score | Reason shown |
|---|---|---|---|
| 1 | Aseem Gupta, Founder/CTO, SuperKalam | 69.7 | Also worked at Razorpay; builds with TypeScript like you |
| 2 | Prateek Sachan, Bolna AI | 60 | Builds with TypeScript like you; works on AI, which you listed as an interest |
| 3 | Neha Gupta, Keploy | 59.7 | Builds with TypeScript like you; works on Developer tools, which you listed as an interest |
| 4 | Dipesh Mittal, DrDroid | 57.5 | Builds with TypeScript like you; works on Developer tools, which you listed as an interest |
| 5 | Agnay Srivastava, Tsenta | 57.1 | Builds with TypeScript like you; works on AI, which you listed as an interest |

69 of the 71 reasons come from shared evidence. The other 2 (both Paasa founders) use the neutral fallback. A truthfulness test (`src/lib/match/__tests__/reasons.test.ts`) checks every reason across all 71 founders for the sample CV and four synthetic profiles. Each value in a reason must match one of your confirmed facts of that kind and the founder's stored record, and the text must equal the template applied to that evidence. Matches are recomputed after every fact change, so a fact you remove drops out of every reason.

**The email.** It has five parts, and each part is filled from one source only. The intro uses your confirmed facts. The commonality line uses shared evidence only, led by the same item as the reason. The "why this startup" line uses the startup's own record. Then come a fixed ask and a sign-off. Every slot is saved as `facts_used` and shown as a checklist beside the editor, with the founder's side and a source link. With no shared evidence there is no commonality sentence and never a "we both". Across all 71 founders, the sample drafts run 59 to 87 words (the limit is 120).

A real generated draft (sample CV → rank 1):

> **Subject:** Also worked at Razorpay, interested in joining SuperKalam
>
> Hi Aseem,
>
> I'm Aarav Mehta, and I studied at MNIT Jaipur. I've worked at Pixelcraft Labs.
>
> We both worked at Razorpay. You build SuperKalam with TypeScript, Node.js and PostgreSQL, the same tools I work with. I'd like to help build SuperKalam ("AI-Powered Super Mentor for Test Prep"), and I saw you're hiring.
>
> Would you be open to a 15-minute call about joining the team? Happy to share what I've built.
>
> Best,
> Aarav

Facts used (11). Shared: Razorpay (founder side "Razorpay (Early engineering team)", from the YC page), TypeScript, Node.js, PostgreSQL (from the startup's stack). You: Aarav Mehta, MNIT Jaipur, Pixelcraft Labs. Startup: its one-liner and its hiring signal (backend and React Native roles on its YC page).

An optional local Ollama rewrite (`OLLAMA_URL`) can make the email sound less templated. A validator (`src/lib/draft/validate.ts`) rejects any rewrite that adds a name, number or company not in the template or facts, invents a shared claim, or runs over 130 words. When it rejects, the template is kept. I only tested this against a mocked model.

**Guardrails on sending** (`src/lib/mail/`, all unit tested):

- `sendTestEmail(draftId)` has no recipient parameter. The address always comes from `TEST_RECIPIENT`, which must be on `ALLOWED_TEST_RECIPIENTS`.
- Every send re-reads the database and refuses any startup domain or subdomain, any founder email candidate and any published address. `+tag` tricks are ignored.
- The subject gets a `[TEST]` prefix, and the body opens with a banner naming the founder it was drafted for.
- Each session gets 20 sends per rolling 24 hours, counted in Postgres.
- The default transport, Ethereal, never delivers mail; it gives a preview link instead.

I checked this by hand: a `TEST_RECIPIENT` on `keploy.io`, allowlisted on purpose, was refused with a 403 before any SMTP connection opened.

## Tools and AI used

**Coding agents.** I built this with AI coding agents: Kiro and Claude-class models running inside T3 Code. An agent drafted the plan, I approved its decisions, then one agent thread per task (T1 to T10) built, tested (typecheck, lint, tests, build) and committed, leaving a handoff note. I set the direction, reviewed the output and made the product calls; the agents wrote most of the code.

**AI-assisted curation.** An agent opened individual public pages at a human pace (one YC page every 6 seconds, robots.txt checked first) and drafted the JSON entries. Every fact carries its source URL, so a person can spot-check any line by opening the link. The seed test enforces the source URLs, the banned-site list and the absence of personal emails and phone numbers.

**AI inside the product:** none by default. The CV parser, the ranking and the draft writer are deterministic. The one optional model is a local Ollama rewrite (default `llama3.2:3b`) behind a validator, off unless `OLLAMA_URL` is set.

**Free tools:** `unpdf` (PDF text), Nodemailer with Ethereal/Mailpit/Gmail SMTP, `node:dns` (MX), Reacher (optional), pdf-lib (sample CV), plus the stack below. No paid APIs and no API keys in the repo.

## Tech stack and architecture

**Stack:** Next.js 16 (App Router, React 19, TypeScript strict), Tailwind v4 and shadcn/ui, PostgreSQL with Drizzle ORM and postgres.js, zod, Nodemailer and Vitest. It is the stack I ship with daily, it uses one language end to end, and it fits in one deploy.

**How the parts fit.** Pages are server components that read Postgres. Client components call Route Handlers under `/api`. All the logic sits in plain TypeScript modules in `src/lib/` with no framework code, so every rule can be unit tested without a database:

- `cv`: parse the CV into facts.
- `match`: score, collect evidence, build the reason.
- `draft`: template, `facts_used`, validator.
- `mail`: guard and transports.
- `emailfind`: name handling, patterns, MX, score.
- `outreach`: status transitions and the follow-up rule.
- `seed`: zod schema and loader.

The dataset is a reviewed JSON file loaded by `pnpm db:seed`. Email candidates are built offline by `pnpm emails:find`, so the hosted app makes no DNS calls. There are 10 tables and 4 migrations. 225 tests in 20 files pass (`pnpm test`), with no database or network needed.

```
CV / answers → lib/cv → facts (you confirm) ─┐
startups.json → zod → db:seed ───────────────┼→ Postgres ← emails:find (DNS MX only)
                                             ↓
            lib/match (weights + evidence + template reasons) → /people, profile
            lib/draft (template + facts_used, optional Ollama + validator) → /drafts
            lib/mail guard (to = TEST_RECIPIENT only) → Ethereal / Mailpit / Gmail-to-self
            lib/outreach (statuses, events, 5-day rule) → /pipeline
```

**No login, on purpose.** An anonymous httpOnly session cookie (`src/proxy.ts`) maps each browser to one profile. Reviewers can try the tool in one click and never see each other's data. Login would add setup and protect nothing for a demo.

**Hosted vs local:**

| Piece | Hosted (Vercel Hobby + Neon Free) | Local |
|---|---|---|
| App, data, matching, drafts, pipeline | Yes | Yes |
| Test send | Ethereal (preview link) | Ethereal, Mailpit (docker) or Gmail to yourself |
| MX lookup | Run once from a laptop; results stored | `pnpm emails:find` |
| SMTP check (Reacher) | No (port 25 blocked) | Optional, own domain only |
| Ollama rewrite | No | Optional |
| Email candidates | Masked on the server | Shown in full |

Deploy prep is done and documented in `docs/DEPLOY.md`: pooler-safe driver settings, migrations on the direct URL, Node runtime on the heavy routes, and `pnpm smoke`, a 5-step HTTP check. The smoke check passed on a local production build with masking on. [PLACEHOLDER: hosted URL, and whether `pnpm smoke` passed against it]

## Costs

**Today: $0.** Vercel Hobby, Neon Free (1 GB storage and 100 compute-hours a month per project, scales to zero), Ethereal, GitHub and DNS lookups are all free. The seed data takes about 10 MB, and each session adds tens of KB. Matching all 71 founders runs in the request with no queue. The only spend was my time.

**At scale.** The app is cheap to serve: each request is a few small queries and the default path makes no model calls. Past the free tiers I'd expect roughly Vercel Pro plus a small paid Neon plan, tens of dollars a month [estimate, prices not re-checked]. The real cost sits in the data:

- Per 1,000 founders: ≈ $10 to $17 cash for the waterfall (table above), against 50 to 80 hours of curation.
- Freshness: founders change jobs, so re-verifying about every 90 days repeats the MX and probe cost but not the curation.
- Model costs stay at zero unless a hosted LLM is added. I would add one only for parsing messy CVs, and still behind the confirm screen.

## Limitations and trade-offs

- **No verified emails.** All 71 founders are in the "guess" band. That is correct for pattern + MX with nothing published and no SMTP check, but it means the method's upper steps (corroboration, SMTP) are tested with synthetic data and mocks, not run live. On masked profiles, the pattern label (`first@`) next to the founder's name still makes the guess easy to rebuild. I left it in because the pattern is the method being shown.
- **Small dataset, skewed to YC.** 34 startups, because YC pages are the one allowed source that reliably names founders with structured bios. That skews the data towards YC-backed, IIT/BITS-heavy teams in Bengaluru. No founder shares the sample CV's college, so the education feature never fires for it (it does fire for IIT Bombay profiles, 12 founders). Facts are as of 6 Dec 2026 and are not re-checked automatically.
- **Rule-based CV parser.** It handles common single-column layouts. Unusual layouts need the paste path or edits on the confirm screen. I chose a parser I can explain and run for free over better accuracy on odd PDFs.
- **Rules, not learned ranking.** The weights are my judgment, not fitted to outcomes. There is no reply data to learn from yet.
- **No real sends, no inbox.** By design. "Sent" and "replied" are recorded by hand.
- **No accounts.** Your work lives in one browser's cookie. Clearing it starts over.
- **Not run for real:** Ollama (no model installed), Reacher (no Docker on the build machine), and the Vercel install itself [PLACEHOLDER: update once deployed].
- **Cut, in plan order:** embeddings for fuzzy sector match, the live Reacher demo on my own domain, growing the dataset past 34, and a mobile layout (it works but is cramped).

[PLACEHOLDER: anything that broke in the final hosted check]

## Beyond the product

**Replace guessing with consent.** The best email address is one the founder gives you. I would add a founder side: a one-click "open to hearing from builders" opt-in with a preferred address, topics and a weekly cap. Opted-in founders rank higher and get verified addresses, and a founder never has to be guessed at. This also fixes the DPDP question at the root, and it gives founders a reason to come back, which is the start of a two-sided network.

**Warm paths before cold ones.** Shared college or employer is the weakest form of common ground. Stronger signals already exist in public: alumni graphs from colleges (placement cells are a natural partner, and I build placement software at Novxarc), communities and hackathons, and GitHub overlap (you contributed to a repo they maintain). "Ask X for an intro" beats any cold email.

**Close the loop with real outcomes.**

- Gmail OAuth (the user's own account and consent) to send from their mailbox and detect replies automatically, with send windows and suggested follow-ups.
- Bounce feedback: every bounce or delivery tunes the pattern priors per domain and per provider, so `first@` at 40 becomes a measured hit rate.
- Learned weights: measure reply rate per reason type (shared employer vs shared stack) and refit the weights from that, keeping the evidence-only reason templates so the explanations stay true.

**Quality over volume, by design.** Daily send caps (say 10 a day), a confirm on each draft, no bulk "send all". Founders who get five careful emails a week keep reading; fifty get the domain marked as spam. Protecting the founder's inbox is what keeps the tool useful.

**Engineering for scale.**

- Curation as a pipeline: robots-aware per-source fetchers, a human review queue, re-checks every 90 days.
- SMTP probes from a warmed VPS pool with PTR records, throttled per provider; paid verifier only for unknowns.
- pgvector embeddings for fuzzy matches ("payments" ↔ "fintech infra"), used to rank only; reasons stay templated.
- Matching as a background job past a few thousand founders; multi-tenancy for colleges; real auth and audit logs.

**Direction as owner.** I'd position it as the honest outreach tool for early-career builders: every claim sourced, every founder protected, and success measured in replies and meetings, not emails sent. The first metric I'd watch is reply rate per 100 emails. The first experiment would be founder opt-in on 20 startups, to see whether consented addresses plus true reasons beat guessed ones.
