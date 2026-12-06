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

