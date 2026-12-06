# Notes for the Methodology Doc

Measured numbers and logs that later tasks (T7, T10) pull into `docs/METHODOLOGY.md`.

## Dataset

Built in T3 on 6 Dec 2026 (IST). Files: `data/seed/startups.json` (the dataset), `data/seed/selection.csv` (every candidate with scores and the keep/drop decision).

**Result:** 34 startups, 71 founders (25 startups with 2 founders, 6 with 3, 3 with 1), 112 sourced past roles and degrees (75 work, 37 education), 34 founders marked technical. 31 startups are in Bengaluru (5 of them have a US HQ on their YC page but their open engineering roles are in Bengaluru), 1 each in Delhi, Gurugram and Surat. 32 are YC companies, 2 are not (Dodo Payments, Keploy).

**How candidates were found (discovery):** about 14 web searches (search-result snippets only) for Indian YC companies and Indian funding news, plus names I already knew. Search results were used only to decide which individual page to open. YC's directory list pages (`/companies?…` and the `/companies/location/…`, `/companies/industry/…` lists) were not fetched.

**Pages actually fetched, by source type:**

| Source type | Requests | Used in the dataset | Notes |
|---|---|---|---|
| YC company pages (`ycombinator.com/companies/<slug>`) | 85 (65 found, 20 were 404 because I guessed the slug wrong) | 32 startups | robots.txt checked first: it allows `/companies/<slug>` and disallows `/companies?*`. One request every 6 s. The page's public JSON gives founders, titles, bios, location, team size, open jobs (with skills) and news headlines. |
| Startups' own sites (about / team / blog pages) | 11, plus 8 quick status checks of likely about URLs | 2 startups (Dodo Payments, Keploy) | robots.txt checked for each startup site before fetching. |
| Funding news articles | 4 (TechCrunch x2, SiliconANGLE, Indian Startup News) | stage for FamPay, Bolna, Clueso, Dodo; FamPay founders' college; Clueso CEO's previous company | Entrackr, Inc42 and YourStory robots.txt also checked; their articles were not needed in the end. |
| GitHub REST API (org repo languages, unauthenticated) | 11 orgs | tech stack for 7 startups | Only orgs linked from the startup's YC page or obviously theirs (Keploy, Dodo). No commit emails read. |
| LinkedIn, Wellfound, Crunchbase, Tracxn, Apollo, any login page | 0 | none | Not used. LinkedIn URLs present in YC's JSON were dropped and are not stored. |

**What each fact rests on:** every founder name and role is from the YC page or the startup's own about page. Of the 112 past roles and degrees, 109 come from the founder's own bio on their YC page and 3 from fetched news articles (each fact stores its `source_url`). Bios are one paraphrased sentence; 4 founders have no bio because their page gave none. Tech stack comes only from skills listed on the startup's own job posts or from its public GitHub languages; 15 startups have no stack because neither source listed one. `public_email` and `generic_email` are null everywhere: no founder work address was printed on a page I read (Peerlist's blog printed one, but Peerlist was dropped, see below).

**Stage (honest about unknowns):** 7 startups have a stage from a named round in a fetched page or a YC news headline (`stage_basis: named_round: …`), 8 are marked pre-seed under a stated rule (YC batch in 2025 or 2026, 15 people or fewer, no later round on the page: `yc_standard_deal`), and 19 are `null` (unknown) because no page I read named the round. Matching should treat null stage as "no signal", not as a mismatch.

**Selection:** hard filters were India HQ or India engineering team, founded 2019 or later, below Series B, product company, named founders. Each candidate was scored 0 to 2 on stack fit (TypeScript/React/Next.js/Node), domain fit (dev tools, AI, B2B SaaS, HR/career/edtech, fintech infra), founder-track signal (founding/early engineer roles, small team), momentum (funding or YC batch in the last 18 months) and location (Bengaluru, remote India or Jaipur scores 2). Because fewer than 40 candidates passed the hard filters, every passing candidate with a total of 4 or more was kept; the cut line of 30 was cleared with 34. 73 candidates are in `selection.csv` (34 kept, 39 dropped).

**Skipped, and why:**
- Acquired or late stage: BharatX, Dyte, Requestly, DeepSource, FunctionUp, Portkey (acquired); Emergent (Series C), Giga ($61M, US), Pibit.ai (200 people), Advantage Club (founded 2016).
- Not India-based on the page I could read: SigNoz, Middleware, CodeAnt AI, Agnost AI, Unsiloed AI, Pipeshift (YC page says San Francisco and lists no India role), Akiflow, Spur, Sei, Peakflo, FactIQ/Defog, Attack Capital, Wavelength, Openbenchmarks. Some of these very likely have Indian teams, but I would not claim it without a page that says so.
- Inactive: Bicycle AI, Toolify, JoinSub, CodeParrot AI.
- Could not verify founders from an allowed page: Hoppscotch (its about page lists placeholder team names), Plane and Smallest.ai (about pages name no founders), Peerlist (funding post gives first names only; its profile pages 404'd), Composio and Portkey (about pages 404).
- Data-quality drops: Slidely AI (one founder's YC bio names a different company as his employer, so I could not tell which was right), Efficient Computation (a one-line bio with nothing to match on), Solari AI (one person).
- Low score: TagMango, Explorex, Material Depot (no stack or hiring signal, or a stack far from TypeScript).

**Known limits:** the dataset leans on YC because YC pages are the one allowed source that reliably names founders with structured bios; that skews it towards YC-backed, IIT/BITS-heavy founding teams. Team sizes are YC's self-reported numbers. Founder facts are as current as each page on 6 Dec 2026 and are not re-checked automatically.

## Matching

Built in T4 (6 Dec 2026). Code: `src/lib/match/` (weights in `weights.ts`). Numbers below are for the fictional sample CV (`public/sample-cv.pdf`, "Aarav Mehta": MNIT Jaipur, interned at Razorpay and Pixelcraft Labs, TypeScript/Next.js/Node/Postgres, 22 skills) plus these answers: sectors dev tools + AI, stage pre-seed or seed, Bengaluru or remote. Same result from the pure test (`src/lib/match/__tests__/ranking.test.ts`) and from the running app (`pnpm dev`, upload → confirm → `GET /api/matches`).

**Weights (total 100):** stack overlap 30, sector 20, shared education 15 (same college; 5 for a different college in the same city), shared past employer 10, location 10 (city you want; 7 for remote), stage 10 (7 if the startup's known stage is one you want, +3 if it publishes engineering roles), technical founder 5. Stack points = 30 x (items of their stack you know / size of their stack), with stacks under 4 items counted as 4 so a one-language stack can't give full points. Plain Jaccard was dropped because it punishes users who list many skills. Missing data scores 0: 19 startups have no known stage and 15 publish no stack, and none of them is penalised beyond losing those points.

**Top 5 for the sample CV (71 founders ranked):**

| Rank | Founder | Startup | Score | Reason shown |
|---|---|---|---|---|
| 1 | Aseem Gupta (Founder/CTO) | SuperKalam | 69.7 | Also worked at Razorpay; builds with TypeScript like you |
| 2 | Prateek Sachan | Bolna AI | 60 | Builds with TypeScript like you; works on AI, which you listed as an interest |
| 3 | Neha Gupta | Keploy | 59.7 | Builds with TypeScript like you; works on Developer tools, which you listed as an interest |
| 4 | Dipesh Mittal | DrDroid | 57.5 | Builds with TypeScript like you; works on Developer tools, which you listed as an interest |
| 5 | Agnay Srivastava | Tsenta | 57.1 | Builds with TypeScript like you; works on AI, which you listed as an interest |

Score range 0 to 69.7, median 37. Of the 71 reasons, 69 are built from shared evidence and 2 use the neutral fallback (both Paasa founders: "Fintech startup in Gurugram"); 19 distinct reason strings. Evidence types used in reasons: sector 53, stack 39, location 31, stage 12, company 1. No founder shares the sample's college (the dataset has no MNIT or JECRC founders), so the education feature never fires for this CV; it does for IIT Bombay profiles (12 founders), covered by the tests.

**Reason templates (the only text a reason can contain):**
- education: "Also studied at {institution}"; same city only: "Also studied in {city}"
- company: "Also worked at {company}"
- stack: "Builds with {skill} like you"
- sector: "Works on {sector}, which you listed as an interest"
- stage: "{Stage} stage, which you're looking for"
- location: "Based in {city}, where you want to work" / "Hires remote, which you're open to"
- fallback (shared points under 8): "{Early-stage} {sector} startup in {city}{, hiring engineers}", each part only if the startup's record has it.

The reason joins the top two evidence items with "; ", preferring two different types, ordered by how personal the link is (college, employer, same study city, stack, sector, stage, location), then by points. Hiring signal and technical-founder points count in the score but are never phrased as something you share.

**Truthfulness check:** `src/lib/match/__tests__/reasons.test.ts` re-derives every slot value in every reason from the raw records: the value must normalise to an id in the user's confirmed facts of that kind and in the founder's stored record (startup stack, sectors, city, remote flag, stage, or experiences), the text must equal the templates applied to the stored evidence, and fallback reasons may only name the startup's own sector, city and stage and never say "you". It runs over all 71 founders for the sample CV and four synthetic profiles. Unconfirmed facts are never used, and matches are recomputed after every fact change, so a removed fact disappears from all reasons (checked by curl in the running app).

## Drafts

Built in T5 (6 Dec 2026). Code: `src/lib/draft/` (template, validator, optional Ollama rewrite), `src/lib/mail/` (test send and guardrails).

**How a draft stays true:** the email has five parts and each is filled from one source. Intro: your confirmed facts (name from the CV header, college, past companies, skills). Commonality: only evidence of a shared type (college, employer, study city, stack, sector, stage, location), led by the item the /people reason leads with. Why this startup: the startup's own record (its one-liner, and "I saw you're hiring" only when it publishes roles). Then a fixed ask and sign-off. Every slot used is saved as `facts_used` and shown as a checklist next to the editor, with the founder's side and a source link for shared facts. If the reason has no shared evidence (the 2 Paasa founders for the sample CV), the draft has no commonality sentence and never says "we both". Hiring and technical-founder signals count in the score but are never written as something you share. The startup's `why_me` note is not used: it is my curation note, not a fact about whoever uses the tool.

**Numbers for the sample CV (all 71 founders):** body length 59 to 87 words (limit under 120); 69 drafts have a commonality sentence, 2 have none. Tested in `src/lib/draft/__tests__/template.test.ts`: every fact used appears in the text, every "you" fact is a confirmed fact, every shared fact matches that founder's stored evidence, every startup fact is from the startup record.

**Optional Ollama rewrite:** off unless `OLLAMA_URL` is set (local only). The model sees the template and the facts list; its output is rejected if it adds any capitalised name, number or company not in the template or facts, invents a shared claim, or runs over 130 words. A rejected rewrite falls back to the template and the reason is logged on the `drafted` event. Not exercised with a real model in this build (tests mock Ollama).

**Real generated draft (sample CV "Aarav Mehta" → rank 1, Aseem Gupta, Founder/CTO of SuperKalam; from `POST /api/drafts {top: 5}` on the running app):**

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

Facts used (11): shared: Razorpay (founder side "Razorpay (Early engineering team)", YC page), TypeScript, Node.js, PostgreSQL (startup stack); you: Aarav Mehta, MNIT Jaipur, Pixelcraft Labs; startup: one-liner and hiring signal ("Senior Backend (Fullstack) and React Native engineer roles, plus a remote internship, on its YC page").

**Test send guardrails (PLAN section 8, all unit tested in `src/lib/mail/__tests__/`):** `sendTestEmail(draftId)` has no recipient parameter; the recipient is `TEST_RECIPIENT` and must be in `ALLOWED_TEST_RECIPIENTS`; it is refused if its domain is any startup's domain (or a subdomain) or it equals any known founder address (+tags ignored), re-checked on every send; subject gets `[TEST]` and the body a banner naming the founder; 20 sends per session per rolling 24 hours. Default transport Ethereal needs no setup and never delivers: without `TEST_RECIPIENT` it sends to `test-recipient@example.com` (RFC 2606 reserved domain) and the UI shows the Ethereal preview link. Gmail (app password, own account) and Mailpit (docker) need an explicit allowlisted recipient. Manual check: a real Ethereal send returned a preview URL that showed the `[TEST]` message; a `TEST_RECIPIENT` at `keploy.io` (allowlisted on purpose) was refused with 403 before any SMTP connection.


## Email finding

Built in T7 (6 Dec 2026). Code: `src/lib/emailfind/` (pure, tested in `src/lib/emailfind/__tests__/`), run with `pnpm emails:find` (`scripts/emails-find.ts` → `src/lib/emailfind/run.ts`). Numbers below are from the run on the local `proofr` database (34 startups, 71 founders) on 6 Dec 2026, 14:34 IST. The run is DNS only: one MX lookup per domain through `node:dns/promises`, 300 ms apart. It never opens a connection to a mail server, and nothing is sent.

**What ran:** step 1 (published address) had nothing to work with: no founder or company address is published on the pages we sourced (`public_email` and `generic_email` are null for all 71 / 34), so step 3 (corroboration) also had no input. Both steps are implemented and tested with synthetic data, and they switch on as soon as the seed carries a published address. Steps 2 (patterns), 4 (MX + provider) and 6 (score) ran for everyone. Step 5 (SMTP via Reacher) is an adapter only: it refuses any domain outside `REACHER_ALLOWED_DOMAINS` (your own) and `pnpm emails:find` never calls it. It is tested with a mocked fetch; it was not run live because Docker isn't installed on the build machine.

**Measured on the sample:**

| Measure | Value |
|---|---|
| Founders processed | 71 (0 opted out) |
| Published addresses found (step 1) | 0 |
| Domains with a corroborated format (step 3) | 0 |
| Candidates generated (step 2) | 566 (8.0 per founder): 68 founders × 8 patterns, 2 founders with multi-part surnames × 10 (8 + 2 joined-surname forms: Manas Kumar Verma, Vimal Singh Rathore), 1 founder with an initial-only surname × 2 (Abhishek E: `first@`, `first.l@`) |
| Domains | 34 (2.1 founders per domain) |
| Domains with MX | 34 of 34 (100%); 0 with no MX, 0 lookups failed |
| Mail provider split | Google Workspace 32 (94%), other 2 (6%: `flatx.co` on GoDaddy `secureserver.net`, `getcore.me` on Amazon SES inbound), Microsoft 365 0, Zoho 0 |
| Confidence | `first@` 40 (prior 30 + MX 10), `first.last@` 35, `firstlast@` 25, `f.last@` 22, `flast@` 20, `first_last@` 18, `last@` 16, `first.l@` 15, joined-surname forms 15 |
| Band distribution (founders, by best candidate) | likely 0, possible 0, guess 71, no MX 0 |
| Band distribution (all candidates) | likely 0, possible 0, guess 566, no MX 0 |
| Catch-all | unknown for all 34 domains / 566 candidates (not probed) |

Reading it honestly: with no published address to corroborate and no SMTP check, the best any founder can reach is 40 ("guess"). That is the correct output for pattern + MX alone: it says which address to try first (`first@` at a small Google Workspace startup) without pretending it is verified. One corroborating address on a domain moves that pattern to 75 ("possible") for every co-founder there; a deliverable SMTP answer on a non-catch-all domain adds 30 more. Google Workspace on 94% of domains is the useful finding for step 5: Google answers RCPT TO per address unless the admin set up a catch-all route, so probing from a proper VPS would be informative for most of this sample. The two "other" domains would need to be tested one by one.

**Indian name handling (all unit tested):** honorifics and suffixes dropped (Dr, Shri, Smt, CA, Jr ...); diacritics stripped (Āditya → aditya); initials kept as initials (A. Kumar → `a.kumar@`, `akumar@`, `kumar@` only; R.K. Sharma; Abhishek E → no surname patterns); single names → `first@` only; multi-part surnames use the last word and add the joined form at prior 5 (the seed's own first/last split decides where the surname starts); transliteration variants (th/t, dh/d, ee/i, oo/u, v/w, sh/s, ksh/x ...) available as an option at prior 5, off in the run so the candidate list stays short.

**Hosted mode:** the profile view and `GET /api/people/[id]` mask every local part (`a****@dodopayments.com`) when `HOSTED=1` or `NODE_ENV=production`; masking happens on the server, so the full guess never reaches the browser (test in `src/lib/people/__tests__/email-candidates.test.ts`). Candidates are never a send target: T5's guardrail re-reads `email_candidates` on every test send. Checked by hand: with `TEST_RECIPIENT` set to a candidate address (`ayush@dodopayments.com`, allowlisted on purpose) the test-send route returned 403 `startup_domain`, and the same address with the domain rule switched off is refused by the candidate rule (`founder_address`).

### Cost per 1,000 founders

Measured inputs from this sample: 8.0 candidates per founder, 2.1 founders per domain (≈ 480 domains per 1,000 founders, so ≈ 480 MX lookups and ≈ 480 catch-all probes), 100% of domains with MX, 0% published addresses on the pages a curator reads. Catch-all share is **not measured** (we did not probe founder domains), so the waterfall row still uses the PLAN's 20 to 35% assumption.

Vendor prices below were read from public pricing pages on **6 Dec 2026** and are **estimates to be re-checked** before quoting: plans change often, and per-1,000 figures are pro-rata from a plan's monthly credits (you'd pay the whole plan or pack).
- Hunter (https://hunter.io/pricing): Starter $49/month for 2,000 credits ($34/month billed yearly), Growth $149/month for 10,000, Scale $299/month for 25,000. 1 credit per email found by Email Finder (free if not found); 0.5 credit per verification (free if unknown). Credits reset monthly.
- ZeroBounce (https://www.zerobounce.net/email-validation-pricing): pay-as-you-go from $39 for 2,000 validations (minimum purchase; ≈ $19.50 per 1,000); ZeroBounce ONE subscription from $99/month (min 10,000 credits); "unknown" results not charged; Email Finder 20 credits per hit.
- NeverBounce (https://www.neverbounce.com/pricing): the page renders its prices with JavaScript, so no figure could be read on 6 Dec 2026. The PLAN's ~$8 per 1,000 is kept as an unverified estimate.
- VPS with port 25 open (~$5 to $7/month) and a HELO domain (~$1/month): PLAN estimates, not re-checked.

| Option | Line items (measured inputs) | Est. cost per 1,000 founders |
|---|---|---|
| Free tier (what we built and ran) | ≈ 480 MX lookups + 8,000 generated candidates: $0 compute. Curation to collect names, roles and domains: ~3 to 5 min per founder ≈ 50 to 80 hours. | $0 cash; time is the real cost (≈ ₹15k to ₹25k at ~₹300/hr) |
| Self-hosted / DIY (Reacher) | + VPS with port 25 ~$5 to $7/month + HELO domain ~$1. ≈ 480 catch-all probes + up to 8,000 candidate probes (fewer if you stop at the first accepted address, in prior order), throttled over a few days. | ≈ $6 to $10 cash + curation time |
| Waterfall (recommended at scale) | DIY for all; paid verifier only for the top candidate of founders whose domain is catch-all or unknown (20 to 35%, assumed) = 200 to 350 checks at ZeroBounce ≈ $19.50/1,000. | ≈ $10 to $17 pro-rata (+ $39 minimum ZeroBounce purchase the first time) |
| Paid finder for context (Hunter) | 1,000 Email Finder lookups = up to 1,000 credits (only found ones are charged). Starter $49 covers it in one month. | ≈ $17 to $25 pro-rata ($34 to $49 Starter month); curation still needed to pick startups and founders |
| Paid verify-only for context | Top 1 candidate per founder: 1,000 checks. All 8 candidates: 8,000 checks. ZeroBounce ≈ $19.50/1,000; Hunter verifier 0.5 credit each (8,000 → 4,000 credits ≈ $60 pro-rata on Growth). | ≈ $20 (top 1, ZeroBounce) to ≈ $156 (all 8, ZeroBounce); ≈ $7.50 to $60 on Hunter credits |

The measured 8.0 candidates per founder (vs the PLAN's ~6) is why verifying every candidate with a paid service is the worst option: verify the top one or two in prior order, or probe yourself and only pay for the unknowns.
