# PLAN: Proofr take-home, a cold-email tool for startups in India

Status: draft for Ritik's approval. No code written yet.
Working name: **Common Ground** (it ranks founders by what you have in common). Rename freely.
Deadline: Mon 7 Dec 2026, 6 PM IST. Target: feature-complete Sun night, submit Mon by 3:30 PM (before the 4 PM call).

Decisions in one place (approve or change these first):

| # | Decision | Default in this plan |
|---|---|---|
| D1 | App shape | One Next.js app (App Router) with Route Handlers under `/api`. No separate backend. |
| D2 | DB | PostgreSQL + Drizzle, `postgres` (postgres.js) driver for both local and Neon. |
| D3 | Hosting | Vercel Hobby + Neon free. Fallback: `docker compose up` (Postgres + Mailpit) + `pnpm dev`. |
| D4 | CV parsing | Deterministic: `unpdf` text extraction + section splitter + dictionaries + regex, then a "What we read" screen where you confirm/edit. Ollama is an optional local-only enhancement. |
| D5 | Ranking | Weighted, explainable feature score (no ML). Every reason string is built from a matched evidence pair with a source. |
| D6 | Email drafting | Template with slots filled only from matched facts. Optional local Ollama rewrite behind a "no new facts" validator. |
| D7 | Test send | Nodemailer. `MAIL_TRANSPORT=ethereal` default (zero config, no key), `gmail` (app password in env) for the real-inbox demo, `mailpit` in docker. Recipient is always `TEST_RECIPIENT`, never a founder. |
| D8 | Users | No auth. Anonymous session cookie maps to one profile, so hosted reviewers don't see each other's data. |
| D9 | Dataset | 40 hand-curated startups (cut line 30), 1 to 3 founders each, committed as `data/seed/startups.json` with a source URL on every fact. |
| D10 | Email finding | Implemented: pattern generation, MX/provider lookup, pattern corroboration, confidence score. SMTP RCPT probing via self-hosted Reacher is an optional adapter, demonstrated only on our own domain. |

---

## 1. Architecture overview

Components:

- **Web UI** (Next.js React Server Components + a few client components): onboarding, people, profile, drafts, pipeline, data explorer.
- **API** (Next.js Route Handlers): profile/CV, matches, people, drafts, test-send, outreach, email candidates.
- **Domain modules** in `src/lib/` (plain TypeScript, unit tested, no framework code):
  - `cv/` extract text, split sections, pull facts.
  - `match/` normalise facts, score features, build reasons.
  - `draft/` fill template from evidence, optional Ollama rewrite + validator.
  - `emailfind/` patterns, MX lookup, corroboration, confidence, optional Reacher client.
  - `mail/` transport factory + the recipient guardrail.
- **Postgres** via Drizzle (schema, migrations, seed).
- **Seed pipeline**: `data/seed/startups.json` → zod validation → `pnpm db:seed` → tables. `pnpm emails:find` fills `email_candidates`.
- **Mail sink**: Ethereal (hosted, default), Mailpit (docker), or Gmail SMTP to your own address.

```mermaid
flowchart LR
  U[You] -->|CV PDF + answers| UI[Next.js UI]
  UI --> API[/Route Handlers/]
  API --> CV[lib/cv<br/>unpdf + rules]
  CV -->|facts| DB[(Postgres<br/>Drizzle)]
  SEED[data/seed/startups.json<br/>hand-curated, sourced] -->|pnpm db:seed| DB
  EF[lib/emailfind<br/>patterns + MX + score] -->|pnpm emails:find| DB
  API --> M[lib/match<br/>weighted features + evidence]
  M -->|ranked matches + reasons| DB
  API --> D[lib/draft<br/>template from evidence]
  D -->|draft| DB
  API --> G{mail guardrail<br/>to = TEST_RECIPIENT only}
  G --> MAIL[Ethereal / Mailpit / Gmail to self]
  API -->|status + events| DB
  OL[(Ollama, local only,<br/>optional)] -.-> CV
  OL -.-> D
```

Data flow per run: upload CV → facts saved (unconfirmed) → you confirm → match job scores every person (~100 rows, runs in-request, <100 ms) → ranked list → pick people → drafts generated → edit → test-send to self → outreach row moves to `test_sent` with an event → you update status/notes later.

## 2. Stack with justification

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript (strict) | Your stack; one language end to end. |
| App | Next.js current stable (App Router), React | UI + API in one deploy; Route Handlers are explicit and easy to walk through. |
| UI | Tailwind + shadcn/ui, `lucide-react`, `sonner` toasts | Copy-in components you own and can explain; fast to look good. |
| DB | PostgreSQL 16, Drizzle ORM + drizzle-kit | Your stack; typed schema, SQL-like queries, plain migration files. |
| Driver | `postgres` (postgres.js) | Same driver locally and on Neon (pooled URL). One code path. |
| Validation | zod | Seed file, API bodies, Ollama JSON output. |
| PDF | `unpdf` | pdf.js build that runs in Node serverless; no native deps. |
| Mail | Nodemailer | Supports Ethereal, Mailpit, Gmail SMTP with the same API. |
| DNS | `node:dns/promises` | MX lookup, free, built in. |
| Tests | Vitest | Parser, scorer, reason truthfulness, send guardrail. |
| Package manager | pnpm | Your default. |

Hosted vs local:

| Piece | Hosted (Vercel + Neon free) | Local only |
|---|---|---|
| App, DB, seed data, matching, drafts | Yes | Yes |
| Test send | Ethereal (preview link shown in UI) or Gmail to self | Mailpit at `localhost:8025` |
| MX lookup | Yes (runs as a script; results stored) | Yes |
| SMTP RCPT probe (Reacher) | No (Vercel blocks port 25) | Optional, docker, own domain only |
| Ollama extraction/rewrite | No | Optional (`OLLAMA_URL`) |

No-hosting fallback for reviewers (README): `git clone` → `cp .env.example .env` → `docker compose up -d` (Postgres + Mailpit) → `pnpm i` → `pnpm db:migrate && pnpm db:seed` → `pnpm dev`. Plus a "no Docker" path: any local Postgres, set `DATABASE_URL`, and the default Ethereal transport needs no setup.

Running cost today: $0 (Vercel Hobby, Neon free 0.5 GB, Ethereal, GitHub).

## 3. Data model

All ids are uuid, all tables have `created_at`. Arrays are `text[]`.

| Table | Key columns | Notes |
|---|---|---|
| `profiles` | `id`, `session_id` (unique), `full_name`, `headline`, `city`, `cv_text`, `cv_filename`, `onboarded_at` | One per anonymous session. No phone, no address stored. |
| `profile_facts` | `id`, `profile_id`, `kind` (education, company, skill, interest, location, activity, hometown), `value`, `normalized`, `source` (cv, answer, manual), `confirmed` bool | The "What we read" list. Matching uses confirmed facts only. |
| `startups` | `id`, `slug`, `name`, `domain`, `website`, `city`, `sectors[]`, `stage` (pre-seed, seed, series-a, series-b+), `founded_year`, `team_size` bucket, `tech_stack[]`, `hiring_signal`, `remote_ok`, `why_me` (your note), `generic_email` (e.g. hello@, only if published), `sources` jsonb, `verified_at` | |
| `people` | `id`, `startup_id`, `full_name`, `first_name`, `last_name`, `role`, `is_technical` bool, `bio` (short, paraphrased), `city`, `public_urls` jsonb (company page, personal site, X, GitHub), `sources` jsonb, `opt_out` bool | Founders only for now. |
| `experiences` | `id`, `person_id`, `kind` (work, education), `org`, `org_normalized`, `title`, `start_year`, `end_year`, `source_url` | Feeds profile view and matching. |
| `email_candidates` | `id`, `person_id`, `address`, `pattern` (first, first.last, f.last, …), `origin` (public_page, pattern, corroborated), `mx_ok`, `mx_provider` (google, microsoft, zoho, other), `smtp_result` (not_checked, deliverable, undeliverable, catch_all, unknown), `confidence` 0–100, `evidence` jsonb, `checked_at` | Never used as a send target. Masked in the hosted UI. |
| `matches` | `id`, `profile_id`, `person_id`, `score`, `rank`, `features` jsonb (per-feature points), `evidence` jsonb (list of `{type, userFact, personFact, sourceUrl}`), `reason` text, `computed_at` | unique (`profile_id`, `person_id`). Recomputed on fact change. |
| `drafts` | `id`, `profile_id`, `person_id`, `subject`, `body`, `facts_used` jsonb, `generator` (template, ollama), `edited` bool, `updated_at` | One live draft per person per profile. |
| `outreach` | `id`, `profile_id`, `person_id`, `status`, `next_step`, `next_step_on` date, `notes`, `updated_at` | unique (`profile_id`, `person_id`). |
| `outreach_events` | `id`, `outreach_id`, `type` (drafted, edited, test_sent, marked_sent, replied, followed_up, meeting_booked, closed, note), `payload` jsonb (e.g. transport, message id, preview URL), `created_at` | Append-only timeline. |

## 4. How each flow step works

### Step 1: Add your background
- Screens: `/start` as a 3-step card flow like Mapped, with a live "What we read" panel on the right.
  1. Upload CV (PDF, max 4 MB) or "Skip, I'll type it" (paste text / fill fields).
  2. Two or three questions: "Where did you grow up and study?", "What do you spend real time on outside work?", "What kind of startup do you want to join (sectors, stage, city/remote)?"
  3. Review facts as editable chips grouped by kind; confirm.
- API: `POST /api/profile/cv` (multipart → text → facts), `POST /api/profile/answers`, `PUT /api/profile/facts` (add/remove/confirm).
- Logic (`lib/cv`): `unpdf` text → split into sections by heading regex (Education, Experience, Projects, Skills, Achievements) → education via degree regex + college alias dictionary (e.g. "JECRC", "JECRC University") → companies from Experience lines (`Title at/— Company`, date ranges) → skills by dictionary with aliases (`next.js|nextjs|next`) → interests from answers via a sector keyword map. Everything lands as `confirmed=false` until you confirm. Phone numbers are detected and dropped.

### Step 2: Find the right people
- Screen: `/people`, table like Mapped: Rank, Person, Role, Company, City, Connection chips (top 2 reasons), score bar. Filters: sector, stage, city, "technical founders only". Header: "N founders ranked for you".
- API: `POST /api/matches/compute` (also auto-run after confirm), `GET /api/matches?sector=&stage=`.
- Logic: section 7.

### Step 3: Profile view
- Screen: right-side sheet on `/people` (deep-linkable `/people/[id]`): name, role, company card (stage, sector, stack, city, hiring signal, your "why me" note), experience timeline, education, "What you have in common" with each evidence item and its source link, email candidates with confidence badge (masked on hosted), button "Draft email".
- API: `GET /api/people/[id]` (person + startup + experiences + match evidence + candidates).

### Step 4: Review and send
- Screen: `/drafts`, split view like Mapped: list of selected people on the left, editor (subject, body) in the middle, compact profile + "facts used" checklist on the right. Buttons: Regenerate, Save, Send test to me. Shows the locked recipient ("Test send goes to you, not the founder").
- API: `POST /api/drafts` (body: person ids, generate), `PATCH /api/drafts/[id]`, `POST /api/drafts/[id]/test-send`.
- Logic: `lib/draft` (section 7) and `lib/mail` guardrail (section 8). On success: outreach `test_sent`, event with transport, message id and Ethereal preview URL.

### Step 5: Track outreach
- Screen: `/pipeline`, board (columns by status) with a table toggle; card click opens notes, next step, date, and the event timeline.
- API: `GET /api/outreach`, `PATCH /api/outreach/[id]` (status, notes, next step), `POST /api/outreach/[id]/events`.
- Details in section 9.

Extra screen (cheap, strong for judging): `/data`, a read-only explorer of the database: every startup with sources, founder count, email confidence distribution, and "how this was sourced". It makes the dataset and the method visible to reviewers.

## 5. The India startup and founder database

### Sources and what their terms allow

| Source | Use | What terms/robots allow | Avoid |
|---|---|---|---|
| YC company pages (`ycombinator.com/companies/<slug>`) | Discover YC India startups, founder names, roles, short bios | robots.txt (checked 6 Dec) allows `/companies/<slug>` and disallows `/companies?*` (filtered list URLs). Read individual pages by hand at low volume, paraphrase, link back. | Crawling filtered directory URLs, calling the directory's internal search API, bulk copying bios. |
| Startups' own sites (About, Team, Careers, Contact) | Founder names/roles, published contact emails, stack and hiring signals | Their own publication; check each site's robots.txt and terms; manual visits. | Anything behind login; harvesting all emails on a site. |
| Founders' own public pages (personal site, GitHub profile, X bio) | Past companies, education, interests the founder chose to publish | Self-published; manual reading. GitHub REST API is allowed within rate limits (60/hr unauthenticated is enough). | Storing anything not professional. |
| GitHub org repos | Tech stack signal (TS/Next.js) | GitHub API terms permit this use. | Scraping user emails from commits. |
| Funding news (Inc42, YourStory, Entrackr) and accelerator portfolio pages | Discovery, stage and recent-funding signal | Read and link; don't republish article text. | Copying articles. |
| Official/open data: data.gov.in company master data (OGDL), MCA public company info | Confirm the legal entity and incorporation year | Open Government Data License allows reuse with attribution. | Storing director DIN/PAN/addresses. |
| Startup India (DPIIT) portal | Discovery only | Self-reported listings; manual browsing. | Bulk export of contact details. |
| LinkedIn, Wellfound, Crunchbase, Tracxn, Apollo-style DBs | Not used | Their terms prohibit scraping/automated collection (LinkedIn especially). | Any automated access; we store nothing taken from them. |

Method: manual curation with an AI assistant opening individual public pages at human pace and drafting the JSON; you spot-check every startup before it's committed. Every fact carries a `source` URL. This is stated plainly in the Methodology Doc under "Tools and AI used".

### Picking startups you'd want to work at

Target 40 (cut line 30, stretch 60). Hard filters:
- HQ or main engineering team in India; founded 2019 or later.
- Early stage: pre-seed to Series A, roughly 5 to 100 people.
- Founders publicly named on a public page.
- Product-engineering company (not services/agency).

Scored (0 to 2 each, keep the top 40):
- Stack fit: TypeScript/React/Next.js/Node in job posts or public repos.
- Domain fit with your interests: dev tools, AI apps/infra, B2B SaaS, HR/career/edtech (close to Novxarc and Proofr), fintech infra.
- Founder-track signal: founding engineer / early engineer roles open, small team, technical founder.
- Momentum: funding or launch in the last 18 months.
- Remote/Jaipur/Bengaluru-friendly.

The spreadsheet of candidates and scores is kept as `data/seed/selection.csv` so the choice is auditable.

### Founders and format
- 1 to 3 founders per startup (all listed co-founders, capped at 3), so roughly 70 to 100 people.
- `data/seed/startups.json`, validated by zod at seed time:

```json
{
  "slug": "example-co",
  "name": "Example Co",
  "domain": "example.co",
  "website": "https://example.co",
  "city": "Bengaluru",
  "sectors": ["devtools", "ai"],
  "stage": "seed",
  "founded_year": 2023,
  "team_size": "11-50",
  "tech_stack": ["typescript", "nextjs", "postgres"],
  "hiring_signal": "Founding engineer role on careers page",
  "remote_ok": true,
  "why_me": "TS/Next.js stack, dev-tools domain, hiring founding engineers",
  "generic_email": "hello@example.co",
  "sources": ["https://example.co/about", "https://www.ycombinator.com/companies/example-co"],
  "founders": [
    {
      "full_name": "A. Founder",
      "role": "Co-founder & CTO",
      "is_technical": true,
      "bio": "Previously engineer at X; built Y.",
      "experiences": [
        { "kind": "work", "org": "X", "title": "Software Engineer", "start_year": 2018, "end_year": 2022, "source_url": "https://..." },
        { "kind": "education", "org": "IIT Bombay", "title": "B.Tech CSE", "source_url": "https://..." }
      ],
      "public_urls": { "company_page": "https://...", "github": "https://github.com/..." },
      "public_email": null
    }
  ]
}
```

What we don't store: personal phone numbers, home addresses, dates of birth, photos, government IDs (DIN/PAN), personal (gmail.com etc.) addresses, family details, anything from behind a login. Only professional facts the person or company published. `opt_out` flag + a README removal note. DPDP Act 2023 flag (not legal advice): it excludes personal data the person made publicly available, but we still keep data minimal, sourced and removable, and never contact anyone.

## 6. Founder email finding and verification

### Method (waterfall, cheapest first)
1. **Published address**: if the founder's own address is on the team/contact page or their own site, record it with its source. Confidence 90.
2. **Generate patterns** from the name and company domain, ordered by prior: `first@`, `first.last@`, `firstlast@`, `f.last@`, `flast@`, `first_last@`, `last@`, `first.l@`. Handle Indian name cases: single names, initials ("A. Kumar"), multi-part surnames, transliteration variants.
3. **Corroborate the pattern**: if any person at the same domain has a published address (or the domain's published emails reveal a format), apply that format to the co-founders. Biggest single confidence boost, and free.
4. **MX + provider lookup**: `dns.resolveMx(domain)`. No MX means no deliverable addresses. Provider (Google Workspace, Microsoft 365, Zoho, which is common in India, other) changes how reliable SMTP probing is.
5. **SMTP RCPT probe** (optional, local only): self-hosted Reacher (`check-if-email-exists`, MIT licence, `docker run reacherhq/backend`). It connects to the MX, does `MAIL FROM`/`RCPT TO`, never sends `DATA`. First probe a random address (`x7k2q9@domain`) to detect catch-all.
   Caveats: most clouds and home ISPs block outbound port 25 (Vercel included); probing many addresses from one IP hurts its reputation and can get it blocklisted; Microsoft 365 and some Google setups give ambiguous answers or throttle; catch-all domains accept everything, so "accepted" means nothing there. Needs a VPS with port 25 open, a real HELO domain and PTR record, and slow throttling.
6. **Confidence score** (0 to 100, stored with evidence):

| Signal | Points |
|---|---|
| Published by the person/company | set to 90 |
| Pattern prior (first@ 30, first.last@ 25, others 5 to 15) | +5 to 30 |
| Pattern corroborated by a published address on the same domain | +40 |
| MX present | +10 (no MX: cap at 0) |
| SMTP deliverable on a non-catch-all domain | +30 |
| Catch-all domain | cap at 60 |
| SMTP undeliverable | set to 0 |

   Bands: 80+ "likely", 50 to 79 "possible", below 50 "guess". The UI shows the band and the evidence list.

### What we implement vs. only describe
- **Implemented and run on the sample**: steps 1 to 4 and 6 (`pnpm emails:find`), results stored in `email_candidates`, shown on profile view and in `/data` as a distribution (e.g. "N likely, N possible, N guess, N no-MX").
- **Implemented as an optional adapter, demonstrated only on our own domain**: step 5 (`REACHER_URL` set → probe). Demo: probe your real address and a fake one on a domain you control, plus the catch-all check, to show the three outcomes. We don't probe founder mailboxes during the assignment (open question Q4).
- **Described only**: running it at scale on a VPS, paid-vendor fallback for unknown/catch-all results, bounce feedback loop from real sends, re-verification every 90 days.
- Guessed addresses are never used as a send target (section 8) and the local part is masked on the hosted demo (`a****@example.co`) so we don't publish a guessed-email list.

### Cost per 1,000 founders (all figures are estimates; vendor prices to be re-checked from public pricing pages on build day and dated in the doc)

| Option | Line items | Est. cost per 1,000 |
|---|---|---|
| Free tier (what we built) | Patterns + corroboration + MX: $0 compute. Curation time to collect names/roles: ~3 to 5 min per founder ≈ 50 to 80 hours. | $0 cash; time is the real cost (at ~₹300/hr for an assistant, ≈ ₹15k to ₹25k) |
| Self-hosted / DIY | + VPS with port 25 open ~$5 to $7/mo, HELO domain ~$1/mo amortised, ~6 probes per founder = ~6,000 probes, fits in a few days of throttled probing | ≈ $6 to $10 cash + same curation time |
| Waterfall (recommended at scale) | DIY for all, paid verifier only for the ~20 to 35% unknown/catch-all (estimate, to be measured), at ~$5 to $10 per 1,000 checks | ≈ $8 to $14 |
| Paid finder for context (Hunter/Snov/Apollo class) | Finder credits, ~$20 to $50 per 1,000 lookups depending on plan | ≈ $20 to $50, plus curation still needed for picking startups |
| Paid verify-only for context (ZeroBounce/NeverBounce class) | ~$5 to $10 per 1,000 verifications × ~6 candidates per founder, or 1 per founder after patterns | ≈ $5 to $60 |

The measured numbers from our sample (hit rates per step, catch-all share, MX providers) replace estimates where we have them.

## 7. CV parsing, matching and personalisation (open-source only)

### Options compared

| Option | Works on free hosting | Accuracy on CVs | Explainability | Cost/latency | Verdict |
|---|---|---|---|---|---|
| Deterministic (unpdf + sections + regex + dictionaries) | Yes | Good for skills/colleges/companies with a confirm screen; weak on odd layouts | Total | ~50 ms, $0 | **Default** |
| Local Ollama small model (qwen2.5:3b or llama3.2:3b) with JSON schema | No (local only) | Better on messy layouts | Medium; needs validation | Seconds per CV on a laptop | **Optional enhanced mode** (`OLLAMA_URL`) |
| transformers.js embeddings (all-MiniLM-L6-v2) | Partly (browser-side; ~23 MB model download) | Good for fuzzy interest/sector similarity, not extraction | Low (a cosine number) | First load slow | Described as a next step; not built unless time is left |

Default: deterministic + human confirmation. It runs anywhere, is fast, and you can explain every line. Enhanced mode: Ollama fills the same zod schema; the result is merged as suggestions, still needing confirmation.

### Ranking features and weights (total 100)

| Feature | Points | How |
|---|---|---|
| Stack/skill overlap | 30 | Jaccard of your skills vs startup `tech_stack` + founder skills, scaled |
| Domain/interest overlap | 20 | Your interest sectors vs startup `sectors` |
| Shared education | 15 | Same institution (alias-normalised) 15; same city of study 5 |
| Shared company/ecosystem | 10 | Same past employer, or same accelerator/community |
| Location fit | 10 | Same city 10, remote-ok 7 |
| Stage fit | 10 | Matches your preferred stage; founding-engineer hiring signal +3 |
| Role fit | 5 | Technical founder (CTO) for an engineering applicant |

Tie-break: hiring signal, then recency of funding. Weights live in one `weights.ts` so you can explain and tweak them.

### Reason strings that stay true
- Each feature returns evidence objects: `{ type, userFact, personFact, sourceUrl }`, e.g. `{ type: "education", userFact: "JECRC University", personFact: "JECRC University (B.Tech 2016)", sourceUrl }`.
- The reason is built from the top two evidence items through fixed templates per type: education → "Also studied at {institution}", stack → "Builds with {skills} like you", sector → "Works on {sector}, which you listed as an interest", company → "Also worked at {company}".
- No evidence, no claim: if nothing matches beyond weak signals, the reason says "Early-stage {sector} startup in {city} hiring engineers". No free text generation in reasons.
- A Vitest test asserts every reason's slot values appear in both the user's confirmed facts and the person's stored record.

### Email personalisation
- Template: greeting, one line on who you are (from confirmed facts), one line on the strongest commonality (from evidence), one line on why this startup (from `why_me`/sectors/stage, which you wrote), a small ask, sign-off. Under 120 words. Subject from the top evidence.
- `facts_used` is saved with the draft and shown as a checklist so you can see what each sentence rests on.
- Optional Ollama rewrite (local): prompt with the facts list only; validator rejects output that adds proper nouns, numbers or company names not in the facts, or runs over 130 words, then falls back to the template.

Example output (made-up person for illustration):

> **Subject:** Fellow Next.js builder, interested in founding-engineer work at Example Co
>
> Hi Ananya,
>
> I'm Ritik, a final-year B.Tech CSE student at JECRC University and the founder of Novxarc, where I build a multi-tenant placement platform in TypeScript and Next.js.
>
> I saw that Example Co is built on Next.js and Postgres, the same stack I ship with every day, and that you're building tools for engineering teams, which is the space I most want to work in.
>
> Would you be open to a 15-minute call about the founding engineer role? Happy to share what I've built.
>
> Best,
> Ritik

## 8. Test-send to myself only

Recommendation: **Nodemailer with a transport switch.**
- `MAIL_TRANSPORT=ethereal` (default, hosted and local): `nodemailer.createTestAccount()` needs no key; the UI shows the Ethereal preview link. Works for any reviewer with zero setup.
- `MAIL_TRANSPORT=gmail`: Gmail SMTP with an app password in `GMAIL_USER`/`GMAIL_APP_PASSWORD` env vars (set only in your local `.env` / Vercel env, never in the repo), to show a real-inbox receipt in the demo.
- `MAIL_TRANSPORT=mailpit`: docker compose, UI at `localhost:8025`.
- Resend: skipped, because it needs an API key.

Hard guardrails (in `lib/mail/guard.ts`, unit tested):
1. `sendTestEmail(draftId)` has no `to` parameter. The recipient is always `TEST_RECIPIENT` from env.
2. At startup and on each send: `TEST_RECIPIENT` must be set and match `ALLOWED_TEST_RECIPIENTS`; otherwise sending is disabled with a clear UI message.
3. Before sending, refuse if the recipient's domain equals any startup domain in the DB, or the address matches any `email_candidates.address` or `public_email`.
4. Subject is prefixed `[TEST]`; the body starts with a banner naming the founder it was drafted for.
5. Rate limit: 20 test sends per session per day.
6. `.env.example` has variable names with empty values only; `.env*` (except the example) is gitignored; before each push we grep the diff for secrets.

## 9. Outreach tracking

- Statuses: `drafted` → `test_sent` → `sent` (you mark it after sending from your own mailbox in a real-world run) → `replied` → `follow_up_due` → `followed_up` → `meeting_booked` → `closed` (won/no-fit) or `no_response`.
- Created automatically when a draft is generated; moved to `test_sent` on a successful test send.
- Board view (columns = status, drag or dropdown to move) with a table toggle (person, company, status, last event, next step, next step date). Overdue next steps are highlighted.
- Card detail: notes (free text), next step + date, and the event timeline from `outreach_events`.
- Follow-up rule: `sent` with no `replied` after 5 days shows as `follow_up_due` (computed at read time, no cron).

## 10. UI direction

What mpped.com does well (from its public landing page, no sign-in): a numbered 3-step story (Add background → Find people → Review and send), a live "What Mapped read" panel split into "From your resume" and "From your answers", a dense ranked table with a single "Connection" column, a split email review with the person's experience on the side, and a pipeline for after the email.

Ours, in the same spirit without copying:
- Layout: left sidebar (Start, People, Drafts, Pipeline, Data), main content, contextual right sheet. Light theme, neutral greys, one accent colour (e.g. indigo or saffron-orange as an India nod), Inter/Geist font.
- Key screens: onboarding cards with the live facts panel; people table with connection chips coloured by type (education, stack, sector, location); profile sheet with timeline; three-pane drafts; kanban pipeline; data explorer.
- Components: shadcn/ui (Table, Sheet, Dialog, Tabs, Badge, Card, Textarea, Select, Progress, Tooltip, Skeleton) + Tailwind + lucide icons + sonner.
- Cheap polish: skeleton loaders, good empty states ("Upload a CV to see your map"), the "N founders ranked for you" counter, chips with icons, a source link icon on every fact, confidence badges with an evidence tooltip, keyboard `j/k` to move between drafts and `⌘↵` to test-send, toasts on save/send, a sample-CV button so reviewers can try it in one click, favicon and OG image.

## 11. Build order (Sun 6 Dec 12:30 PM IST to Mon 7 Dec 6 PM IST)

Dataset curation runs in parallel from 1 PM (a separate agent drafts startup entries from public pages; you review in batches at 3:30 PM and 7 PM).

| Time (IST) | Block | Done at the end |
|---|---|---|
| Sun 12:30 to 1:00 | Approve plan, answer open questions | Final decisions |
| 1:00 to 2:00 | Scaffold Next.js + Tailwind + shadcn, Drizzle schema + migration, docker compose (Postgres + Mailpit), `.env.example`, push to GitHub. Start curation agent. | App boots, tables exist |
| 2:00 to 3:15 | Step 1: CV upload, `lib/cv`, answers, "What we read" confirm screen + parser tests | Your CV becomes confirmed facts |
| 3:15 to 3:45 | Lunch / buffer; review first ~15 startups | |
| 3:45 to 4:30 | Seed loader + zod schema, load first batch, `/data` basic table | Real startups in DB |
| 4:30 to 6:00 | Steps 2 + 3: `lib/match` + evidence + reasons + tests, `/people` table, profile sheet | Ranked list with true reasons |
| 6:00 to 7:15 | Step 4: drafts, editor, mail transports, guardrails + tests, test send to self | Test email arrives (Ethereal + Gmail) |
| 7:15 to 7:45 | Dinner; review second batch (reach 30+) | |
| 7:45 to 8:45 | Step 5: outreach rows, events, board + table, notes/next step | Status changes tracked |
| 8:45 to 9:30 | `lib/emailfind` + `pnpm emails:find` on the sample; record numbers | Confidence per founder, stats in `/data` |
| **9:30** | **MVP cut line: all 5 steps run end to end locally on 30+ real startups** | |
| 9:30 to 10:30 | Deploy: Neon + Vercel, migrate + seed hosted, smoke test whole flow on hosted | Hosted link works |
| 10:30 to 11:30 | UI polish list (section 10), sample-CV button | Looks finished |
| 11:30 PM to 12:30 AM | README (setup, no-hosting fallback, architecture, guardrails), fresh-clone test, screenshots | Reviewer can run it |
| 12:30 AM | Stop. Write STATUS entry. Sleep. | |
| Mon 8:00 to 10:30 | Methodology Doc draft (`docs/METHODOLOGY.md` → paste to Google Doc), form note with real numbers | Doc ~80% |
| 10:30 to 10:50 | Buffer / bug fixes | |
| 11:00 to ~12:30 | Call (blocked) | |
| 12:30 to 2:00 | Finish Doc, "Beyond the product", optional: grow dataset to 50, Reacher own-domain demo | Doc final |
| 2:00 to 3:00 | Final hosted check, fresh clone, set Doc sharing to "anyone with link", re-check no secrets in git history | |
| 3:00 to 3:30 | **Submit the Tally form** | Submitted |
| 3:30 to 6:00 | 4 PM call; rest is pure buffer. Fixes only if something is broken. | |

## 12. Risks and cuts

| Risk | Mitigation |
|---|---|
| Curation takes longer than planned | Parallel agent from 1 PM; cut line 30 startups; fewer fields (bio optional) |
| CV parsing misreads layouts | Confirm/edit screen + paste-text path; test with 3 CV styles |
| unpdf or Next body limits on Vercel | 4 MB cap; client-side text extraction fallback with pdf.js if needed |
| Gmail app password not available (2FA off) | Ethereal is the default anyway |
| Neon/Vercel deploy issues | Local docker flow is fully documented; hosted is a bonus to the GitHub link |
| Hosted demo abuse | Anonymous sessions, send rate limit, recipient locked |
| Founders' data concerns | Sourced, minimal, masked guesses, opt-out flag |
| Running out of time Monday | Submit by 3:30 PM, Doc drafted from `docs/` notes written during the build |

Cut first (in order): transformers.js embeddings, Ollama modes, Reacher demo, drag-and-drop on the board (keep dropdown), `/data` charts (keep table), dataset beyond 30, keyboard shortcuts.

Keep no matter what: all 5 steps end to end on real data, true reason strings with sources, the send guardrail, email-finder confidence on the sample, README with local setup, the Methodology Doc, no secrets in the repo.

## 13. Methodology Doc outline

**Approach**
- Problem as understood: early-career people need warm, specific outreach to Indian startup founders; generic cold mail fails.
- What was built: 5-step flow plus a transparent database explorer.
- From brief to product: used Mapped's public flow as reference, defined "true personalisation" as the core constraint, chose explainable rules over black-box AI.
- Feeds from: this plan, screenshots, final feature list.

**Data sourcing**
- Sources table and what each site's terms allow (section 5); LinkedIn and paid DBs deliberately excluded.
- Selection criteria and scores; link to `selection.csv`.
- Final counts: [N startups], [N founders], [N sectors], [N cities], every fact sourced.
- Privacy: what is not stored, opt-out, DPDP flag.

**Email-finding method**
- Waterfall: published → patterns → corroboration → MX/provider → optional SMTP probe → confidence.
- Measured on sample: [N published], [N corroborated], [MX provider split], [band distribution].
- SMTP caveats (port 25, catch-all, IP reputation) and why we didn't probe founders.
- Cost per 1,000 table with estimates labelled.

**Matching and personalisation**
- Feature weights table and why.
- Evidence objects and template reasons; the truthfulness test.
- Email template, `facts_used`, optional local LLM with validator; one real example from the sample.

**Tools and AI used**
- Coding agents used and how (planning, scaffolding, curation drafts with human review).
- Open-source libs: unpdf, Drizzle, Nodemailer, shadcn/ui; optional Ollama model names; Reacher.
- No paid APIs, no keys in repo.

**Tech stack and architecture**
- Diagram from section 1; why one Next.js app; why Postgres/Drizzle; hosted vs local.
- Guardrails as architecture (send path can't reach founders).

**Costs**
- Today: $0 (list each free tier).
- At scale: hosting estimate for [N users], per-1,000-founder data costs, where cost actually sits (curation time).

**Limitations and trade-offs**
- Rules-based parser vs LLM; small dataset; no real sends; no auth; reasons limited to what's published; estimates not yet measured at scale.
- What was cut and why (from section 12).

**Beyond the product**
- Founder-side opt-in ("open to hearing from builders") to replace guessing with consent.
- Warm paths: shared communities, college alumni graph, GitHub collaboration overlap.
- Reply-aware pipeline via Gmail API with user OAuth; send windows; follow-up suggestions.
- Scale: scheduled re-verification jobs, bounce feedback to tune pattern priors per provider, pgvector for semantic match, multi-tenant for colleges (tie-in with placement cells).
- Product direction: measure reply rate per reason type and learn weights; quality over volume (daily caps by design).

### Draft form note (database and founder-email approach)

> I built a hand-curated database of [N] early-stage Indian startups ([N] founders) that I would want to join as a full-stack TypeScript/Next.js engineer, picked by stack fit, domain, founder-track hiring signals and recent momentum. Founder names and backgrounds come only from public pages that allow it: YC company pages (individual pages, per robots.txt), the startups' own team/about pages, founders' own sites and GitHub, and open government company data. No LinkedIn or paid-database scraping, and every fact has a source URL.
> For emails, I use a waterfall: addresses the founder published, then name-pattern guesses on the company domain, corroborated by any published address on the same domain, then an MX/provider check, with optional SMTP RCPT verification through self-hosted Reacher (not run on founders, because of port-25 and IP-reputation limits and because we never contact them). Each address gets a confidence score with its evidence. On the sample: [N likely / N possible / N guess]. Cost per 1,000 founders: about $0 for pattern + MX, about $[X] with a self-hosted verifier, about $[Y] with a paid verifier only for unknowns, compared with $[Z] for paid finders (estimates). The tool never emails founders: test sends go only to my own allowlisted address.

## 14. Open questions for you

1. **Test send**: OK with Ethereal as the hosted default and Gmail (app password, your own address) for the demo? Does your Gmail have 2FA so an app password is possible?
2. **CV in the repo**: I suggest not committing your real CV; the repo ships a fictional sample CV for reviewers, and you demo with yours. OK?
3. **Startup preferences**: any must-include startups, sectors to skip, or city constraints beyond "remote or Jaipur/Bengaluru friendly"?
4. **SMTP probing**: keep it to your own domain only (recommended), or allow a low-volume probe on the sample founders' domains?
5. **AI-assisted curation**: OK for an agent to draft dataset entries from public pages while you review each one, disclosed in the Doc?
