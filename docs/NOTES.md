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
