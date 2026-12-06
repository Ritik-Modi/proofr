# Common Ground

A cold-email tool for reaching founders of Indian startups, built for the Proofr founding-engineer take-home ([brief](docs/BRIEF.md)) with [mpped.com](https://mpped.com) as the reference. You add your background (a CV and three questions). The tool ranks 71 founders of 34 hand-curated Indian startups by what you actually share with each one: college, past employer, stack, sector, city, stage. It then writes a short email built only from those shared facts and lets you edit it and send a test copy to yourself. A small pipeline tracks what happened next. Every connection and every sentence points back to a fact you confirmed and a public page you can open. The tool never emails a founder, and it needs no API keys.

## Screenshots

Placeholders, to be added before submission:

- `docs/screenshots/landing.png`: landing page with the four steps
- `docs/screenshots/start.png`: Step 1, CV upload and the "What we read" panel
- `docs/screenshots/people.png`: Step 2, ranked founders with connection chips
- `docs/screenshots/profile.png`: Step 3, profile sheet with "What you have in common" and email candidates
- `docs/screenshots/drafts.png`: Step 4, three-pane draft editor with "Facts used"
- `docs/screenshots/pipeline.png`: Step 5, pipeline board and the detail sheet
- `docs/screenshots/data.png`: the database explorer

## The 5-step flow

| Brief step | Screen | What happens |
|---|---|---|
| 1. Add your background | `/start` | Upload a PDF CV (or click **Try sample CV**, or paste text), answer three questions, then review the facts we read as editable chips and confirm them. Phone numbers and emails are removed before parsing. Only confirmed facts are used anywhere. |
| 2. Find the right people | `/people` | "71 founders ranked for you": rank, person, role, company, city, connection chips and a one-line reason, plus a score bar. You can filter by sector, stage, city or technical founders only. |
| 3. Profile view | sheet on `/people`, or `/people/[id]` | Company card, experience timeline, education, "What you have in common" (each item with its source link and score breakdown), and founder email candidates with a confidence band. |
| 4. Review and send | `/drafts` | List on the left, the editor (subject, body, word count) in the middle, and the founder profile plus "Facts used" on the right. Buttons: Save, Regenerate and **Send test to me**. The recipient is locked to your own address. Keyboard: `j`/`k` to move between drafts, `⌘S` to save, `⌘↵` to send a test. |
| 5. Track outreach | `/pipeline` | Board (one column per status) or table. Each card has notes, a next step with a date, quick actions (Mark sent, Log reply, Book meeting, ...) and the event timeline. "Follow-up due" appears 5 days after a sent email with no reply. |

`/data` is a read-only explorer of the database: every startup and founder with source links, how the data was sourced, and the founder-email statistics.

The sidebar ticks off the four app steps (Start, People, Drafts, Pipeline) as you complete them. It also carries a permanent note that test sends go only to you.

## Quick start for reviewers

Needs Node 20 or later (built on Node 26), pnpm (`npm i -g pnpm` or `corepack enable`) and PostgreSQL (tested with 17; the docker path uses 16). Test sends work with no setup: the default transport is [Ethereal](https://ethereal.email), a fake SMTP service that never delivers mail and gives you a preview link instead.

### (a) Local Postgres (Homebrew or any Postgres)

```bash
git clone <this repo> common-ground && cd common-ground
createdb proofr                      # Homebrew: brew install postgresql@17 && brew services start postgresql@17
cp .env.example .env
# edit .env and set DATABASE_URL, e.g.
#   DATABASE_URL=postgres://<your-mac-username>@localhost:5432/proofr
pnpm i
pnpm db:migrate                      # creates the tables (drizzle/*.sql)
pnpm db:seed                         # loads data/seed/startups.json: 34 startups, 71 founders
pnpm emails:find                     # builds founder email candidates (DNS MX lookups only, no mail server contacted)
pnpm dev                             # http://localhost:3000
```

Open http://localhost:3000, click **Get started**, then **Try sample CV**. The sample is a fictional CV (`public/sample-cv.pdf`).

`pnpm emails:find` needs internet access for DNS. If it fails offline, the app still works; profiles then show "not looked up yet" for emails.

### (b) Docker compose (Postgres + Mailpit)

[`docker-compose.yml`](docker-compose.yml) starts Postgres 16 on port 5432 (user, password and database all `proofr`) and Mailpit (SMTP on 1025, web inbox on http://localhost:8025). Stop any local Postgres on 5432 first.

```bash
git clone <this repo> common-ground && cd common-ground
docker compose up -d
cp .env.example .env
# edit .env:
#   DATABASE_URL=postgres://proofr:proofr@localhost:5432/proofr
#   MAIL_TRANSPORT=mailpit
#   TEST_RECIPIENT=you@example.com
#   ALLOWED_TEST_RECIPIENTS=you@example.com
pnpm i
pnpm db:migrate && pnpm db:seed && pnpm emails:find
pnpm dev
```

Test sends then land in the Mailpit inbox at http://localhost:8025. Mailpit needs `TEST_RECIPIENT` and `ALLOWED_TEST_RECIPIENTS`. You can also leave `MAIL_TRANSPORT` empty to keep using Ethereal.

### Checks

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

The tests and the build don't need a database.

## Environment variables

Everything except `DATABASE_URL` is optional. `.env.example` lists every variable with empty values. `.env` is gitignored.

| Variable | Default | What it does |
|---|---|---|
| `DATABASE_URL` | none (required) | Postgres connection string, e.g. `postgres://you@localhost:5432/proofr`. On Neon, the pooled URL. |
| `DATABASE_URL_UNPOOLED` | none | Optional. Neon's direct URL; `pnpm db:migrate` prefers it when set. |
| `MAIL_TRANSPORT` | `ethereal` | `ethereal` (preview link, never delivers), `mailpit` (docker inbox) or `gmail` (real inbox, your own account). |
| `TEST_RECIPIENT` | `test-recipient@example.com` with Ethereal; none otherwise | The only address a test email can go to. It must be your own. |
| `ALLOWED_TEST_RECIPIENTS` | none | Comma-separated allowlist. `TEST_RECIPIENT` must be on it, or sending is disabled with a message in the UI. |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | none | Only for `MAIL_TRANSPORT=gmail`. Use a [Google app password](https://support.google.com/accounts/answer/185833), kept in `.env` only. |
| `MAILPIT_HOST`, `MAILPIT_PORT` | `localhost`, `1025` | Only for `MAIL_TRANSPORT=mailpit`. |
| `OLLAMA_URL`, `OLLAMA_MODEL` | off, `llama3.2:3b` | Optional local rewrite of drafts by [Ollama](https://ollama.com), e.g. `http://localhost:11434`. A validator rejects any rewrite that adds names, numbers or claims not in the facts, and the template is kept. |
| `REACHER_URL`, `REACHER_ALLOWED_DOMAINS`, `REACHER_SECRET` | off | Optional SMTP check through self-hosted [Reacher](https://github.com/reacherhq/check-if-email-exists). It only probes domains on the allowlist (your own). `pnpm emails:find` never calls it. |
| `HOSTED` | off | Set to `1` on a public deployment. It masks guessed founder emails (`a****@domain`) on the server. Production builds mask anyway. |

## Architecture

One Next.js 16 app (App Router, React 19, TypeScript strict). Pages are server components that read Postgres through Drizzle. Client components call Route Handlers under `/api`. All logic lives in plain TypeScript modules in `src/lib/`, with no framework code, and is unit tested. There is no login. An anonymous httpOnly session cookie (`src/proxy.ts`) maps each browser to one profile, so two reviewers never see each other's data.

```mermaid
flowchart LR
  U[You] -->|CV PDF / text + answers| UI[Next.js pages<br/>/start /people /drafts /pipeline /data]
  UI --> API[/Route Handlers<br/>/api/profile, matches, people,<br/>drafts, outreach, progress/]
  API --> CV[lib/cv<br/>unpdf + redact + sections + dictionaries]
  CV -->|facts, unconfirmed until you confirm| DB[(Postgres<br/>Drizzle)]
  SEED[data/seed/startups.json<br/>34 startups, 71 founders, sourced] -->|zod + pnpm db:seed| DB
  EF[lib/emailfind<br/>names + patterns + corroboration + MX + score] -->|pnpm emails:find, DNS only| DB
  API --> M[lib/match<br/>weighted features + evidence + template reasons]
  M -->|ranked matches + reason evidence| DB
  API --> D[lib/draft<br/>template from shared facts + facts_used]
  D -->|drafts| DB
  API --> G{lib/mail guard<br/>to = TEST_RECIPIENT only,<br/>never a startup domain or candidate}
  G --> MAIL[Ethereal / Mailpit / Gmail to yourself]
  API --> O[lib/outreach<br/>statuses, transitions, follow-up rule]
  O -->|status + events| DB
  OL[(Ollama, local, optional)] -.->|rewrite, validated| D
  RE[(Reacher, local, optional,<br/>own domain only)] -.-> EF
```

| Module | Job |
|---|---|
| `src/lib/cv` | PDF text (`unpdf`), phone and email redaction, section splitting, education / company / skill extraction, answers to facts, alias dictionaries for colleges, skills, sectors and cities. |
| `src/lib/match` | Weights in `weights.ts` (stack 30, sector 20, education 15, company 10, location 10, stage 10, role 5). Each feature returns evidence `{type, userFact, personFact, sourceUrl}`, and the reason is filled from fixed templates using that evidence only. |
| `src/lib/draft` | Email template filled from your confirmed facts, the shared evidence and the startup record. Under 120 words, with `facts_used` saved alongside. Optional Ollama rewrite behind `validateRewrite()`. |
| `src/lib/mail` | Transport factory, recipient guard, `[TEST]` prefix and banner, rate limit. `sendTestEmail(draftId)` has no recipient parameter. |
| `src/lib/emailfind` | Indian name parsing, 8 patterns with priors, corroboration from published addresses, MX and provider lookup, confidence and bands, masking, the Reacher adapter. |
| `src/lib/outreach` | Allowed status transitions, the read-time follow-up rule (5 days), overdue next steps. |
| `src/lib/seed` | Zod schema for the dataset and an idempotent upsert loader. |
| `src/db/schema.ts` | All 10 tables from [PLAN section 3](docs/PLAN.md#3-data-model). Migrations are in `drizzle/`. |

## Safety guardrails

- **Founders are never emailed.** `sendTestEmail` takes no recipient. The address always comes from `TEST_RECIPIENT`, which must be on `ALLOWED_TEST_RECIPIENTS`. Before every send, the guard re-reads the database and refuses any recipient on a startup's domain (including subdomains and website hosts), any founder email candidate, or any published founder or company address. Subjects get a `[TEST]` prefix and the body opens with a banner naming the founder it was drafted for. There is a limit of 20 test sends per session per 24 hours. "Mark sent" in the pipeline only records an email you sent yourself from your own mailbox. All of this is unit tested in `src/lib/mail/__tests__/`.
- **No mail server is contacted to find emails.** `pnpm emails:find` does DNS MX lookups only. The optional Reacher adapter refuses any domain that isn't on your own allowlist before it makes a request.
- **No scraping against site terms.** The data comes from individual YC company pages (robots.txt allows `/companies/<slug>`, and the disallowed directory list URLs were not fetched), startups' own about pages, a few funding articles and the GitHub REST API, read one page at a time. Nothing comes from LinkedIn, Wellfound, Crunchbase, Tracxn, Apollo or any page behind a login. A test enforces the banned-site list on the seed file.
- **Minimal personal data.** Only professional facts the founder or company published, each with a source URL. No phone numbers, personal addresses, photos or government IDs. Each founder has an `opt_out` flag, which also removes their email candidates. To have someone removed, open an issue on the repo.
- **Masking.** With `HOSTED=1` (or in production) guessed founder addresses are masked on the server, so the full guess never reaches the browser.
- **No keys in the repo.** The app needs no API keys. `.env*` is gitignored except the empty `.env.example`. The docker-compose Postgres password `proofr` is a throwaway local credential, not a secret.

## Data

Full sourcing log: [docs/NOTES.md](docs/NOTES.md#dataset). Selection sheet: [data/seed/selection.csv](data/seed/selection.csv).

| | Count |
|---|---|
| Startups | 34 (31 in Bengaluru, 1 each in Delhi, Gurugram and Surat), picked from 73 scored candidates |
| Founders | 71 (34 technical), 1 to 3 per startup |
| Sourced past roles and degrees | 112 (75 work, 37 education), each with its own `source_url` |
| Sources | 32 individual YC company pages, 2 startups' own about pages, 4 funding articles, 11 GitHub orgs (stack for 7 startups) |
| Founder email candidates | 566 (8 per founder) on 34 domains, all with MX (Google Workspace 32, other 2). No founder published an address, so nothing could be corroborated and every founder is in the "guess" band (best = `first@`, confidence 40). See [docs/NOTES.md](docs/NOTES.md#email-finding), which also has the cost per 1,000 founders. |

Startups were chosen as places the author would want to work: India HQ or India engineering team, founded 2019 or later, below Series B, product companies, named founders, scored on stack fit (TypeScript / React / Next.js / Node), domain, founder-track hiring signal, momentum and location.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Dev server on http://localhost:3000 |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint |
| `pnpm test` / `pnpm test:watch` | Vitest, once or watching |
| `pnpm db:migrate` | Apply `drizzle/*.sql` to `DATABASE_URL` |
| `pnpm db:generate` | Write a new migration after editing `src/db/schema.ts` |
| `pnpm db:seed` | Validate and upsert `data/seed/startups.json`. Safe to re-run: ids survive, so your matches and drafts stay. |
| `pnpm emails:find` | Build founder email candidates with MX and provider lookup (DNS only). Safe to re-run. |
| `pnpm db:studio` | Drizzle Studio to browse the database |
| `pnpm cv:sample` | Regenerate the fictional sample CV `public/sample-cv.pdf` |
| `pnpm smoke [BASE_URL]` | Run the 5-step flow over HTTP against a running app (default `http://localhost:3000`) as a new session; exits 1 on failure. Its one test send happens only via Ethereal. `SMOKE_EXPECT_MASKED=1` also checks hosted email masking. |

## Tests

222 Vitest tests in 19 files, all pure (no database or network needed):

- **CV parsing**: sections, colleges, companies, skills, and that phone numbers and emails are removed.
- **Seed file**: 30 to 40 startups, 1 to 3 founders each, every fact sourced, no banned sites, no personal emails or phones, ids match the parser's dictionaries, and `selection.csv` matches the JSON.
- **Matching**: each feature scorer, missing data scoring zero, tie-breaks, and a **truthfulness test**: for all 71 founders, every value quoted in a reason appears both in your confirmed facts and in the founder's stored record.
- **Drafts**: template truthfulness over all 71 founders, the word limit, no "we both" claim without shared evidence, the Ollama validator and a mocked rewrite.
- **Mail guardrails**: allowlist, startup domain and subdomain, candidate and published addresses, `+tag` tricks, rate limit, `[TEST]` banner, and every refusal path of `sendTestEmail`.
- **Pipeline**: transitions, the follow-up rule and overdue dates.
- **Email finder**: Indian name cases (initials, single names, multi-part surnames, honorifics, diacritics), pattern priors, corroboration, MX providers, scores and bands, masking, and the Reacher allowlist.
- **Sidebar progress**: when each step counts as done.

## Project structure

```
src/
  app/
    page.tsx                landing
    (app)/                  sidebar layout: start, people, people/[id], drafts, pipeline, data
                            (each with a loading.tsx skeleton)
    api/                    route handlers: profile, matches, people, drafts, outreach, progress
    icon.svg, opengraph-image.tsx
  components/               shell (sidebar, header, empty state, skeletons), start, people, drafts, pipeline, data, ui (shadcn)
  db/                       schema.ts, lazy getDb()
  lib/                      cv, match, draft, drafts, mail, emailfind, outreach, people, profile, progress, seed, data
  proxy.ts                  anonymous session cookie
data/seed/                  startups.json (the dataset), selection.csv (every candidate and its score)
drizzle/                    SQL migrations
scripts/                    seed.ts, emails-find.ts, make-sample-cv.ts, smoke.ts
public/sample-cv.pdf        fictional sample CV
docs/                       BRIEF, PLAN, TASKS, NOTES, DEPLOY
```

## Limitations

- The CV parser is rule-based (regex and dictionaries). It handles common single-column layouts. Unusual layouts need the paste-text path or edits on the confirm screen. The optional Ollama mode was tested only against a mocked model.
- The dataset is small (34 startups) and leans on YC, because YC pages are the one allowed source that reliably names founders with structured bios. That skews it towards YC-backed, IIT/BITS-heavy teams. Facts are as of 6 Dec 2026 and aren't re-checked automatically. Stage is unknown for 19 startups and stack is unknown for 15.
- Founder emails are ranked guesses: no published addresses, no corroboration, no SMTP check on founders. The Reacher adapter is tested with mocks only.
- No real sends. Test sends go to your own address, and "sent", "replied" and other statuses are recorded by hand. There is no inbox integration.
- No accounts. Your work lives in an anonymous cookie on one browser. Clearing cookies starts a new profile.
- The layout is built for desktop. Small screens work but are cramped.

## Docs

- [docs/BRIEF.md](docs/BRIEF.md): the assignment brief
- [docs/PLAN.md](docs/PLAN.md): the build plan (architecture, data model, sources, email method, matching, guardrails, UI)
- [docs/TASKS.md](docs/TASKS.md): task breakdown with a handoff note per task
- [docs/NOTES.md](docs/NOTES.md): measured numbers (dataset, matching, drafts, email finding, cost per 1,000 founders)
- [docs/DEPLOY.md](docs/DEPLOY.md): hosting on Vercel Hobby + Neon Free, smoke test, wiping visitor data, free-tier limits
