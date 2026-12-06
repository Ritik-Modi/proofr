# Build tasks (one T3 thread per task, run in order)

Source of truth: [PLAN.md](./PLAN.md). Each thread does exactly one task, commits on `main` in this checkout, ticks its box here, and adds a short "Handoff" note under the task (what was built, how to run it, anything the next task must know).

Open questions in PLAN.md section 14 are answered with the plan's defaults until Ritik says otherwise:
- Test send: Ethereal default, Gmail optional via env. Mailpit in docker compose.
- Real CV is not committed; the repo ships a fictional sample CV.
- Startups: plan's criteria (dev tools, AI, B2B SaaS, HR/career/edtech, fintech infra; remote/Jaipur/Bengaluru friendly).
- SMTP probing: own domain only; never probe founder mailboxes.
- AI-assisted curation is OK, disclosed in the Doc; every fact has a source URL.

Environment facts: macOS, Node 26, pnpm, local Homebrew PostgreSQL 17 on localhost:5432 (running). Docker is NOT installed, so `docker-compose.yml` is written for reviewers but local dev uses the Homebrew Postgres. No git remote yet.

Rules for every task: follow PLAN.md; keep code simple and explainable; TypeScript strict; no API keys or secrets in the repo; never send email to anyone except `TEST_RECIPIENT`; respect site terms and robots.txt (no LinkedIn, Wellfound, Crunchbase, Tracxn); `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` must pass before committing.

- [x] T1 Scaffold: Next.js (App Router, TS strict, src/), Tailwind + shadcn/ui, Drizzle + postgres.js, full schema from PLAN section 3 + first migration, `db:migrate`/`db:seed` scripts (seed can be a stub), docker-compose.yml (Postgres + Mailpit), `.env.example`, Vitest, app shell (sidebar: Start, People, Drafts, Pipeline, Data) with placeholder pages, anonymous session cookie → profile helper.
  - **Handoff (T1, commit 851111d)**
    - Stack: Next.js 16.5 (App Router, Turbopack, React Compiler, `src/`), TS strict, Tailwind v4, shadcn/ui (radix-nova style; components: table, sheet, dialog, tabs, badge, card, textarea, select, progress, tooltip, skeleton, sonner, input, label, separator, button). `cn` comes from the `cn` package (shadcn's), re-exported by `src/lib/utils.ts`. `cacheComponents` is OFF on purpose so `cookies()` works in pages without Suspense boundaries.
    - DB: `src/db/schema.ts` has all 10 tables from PLAN section 3 (enum-like columns are `text` with TS unions, constants like `OUTREACH_STATUSES` exported). `getDb()` in `src/db/index.ts` is lazy (build needs no DB). Migration `drizzle/0000_*.sql` is applied to local `proofr` and `proofr_test`. After schema edits: `pnpm db:generate && pnpm db:migrate`.
    - Session: `src/proxy.ts` sets an httpOnly `proofr_sid` uuid cookie on first request; `getOrCreateProfile()` in `src/lib/session.ts` (server only) returns this session's profile. Pure helpers in `src/lib/session-id.ts`. Cookies can only be set in proxy/route handlers/server actions, not in pages.
    - Shell: route group `src/app/(app)/` with sidebar (`src/components/shell/`); `/` redirects to `/start`. Pages are placeholders; `/start` already calls `getOrCreateProfile()`.
    - Run: `cp .env.example .env`, set `DATABASE_URL=postgres://<you>@localhost:5432/proofr` (Homebrew PG) → `pnpm i` → `pnpm db:migrate` → `pnpm dev`. Checks: `pnpm typecheck lint test build` (run each). `pnpm db:seed` is a stub that T3 replaces.
    - Tests: Vitest, `src/**/*.test.ts`, `@` alias set in `vitest.config.ts`. For DB tests use `proofr_test`.
    - Gotchas: run pnpm/dlx non-interactively (`</dev/null`, `--yes`), it hung once without a TTY. `pnpm-workspace.yaml` allows the esbuild build script (needed by tsx/drizzle-kit). ESLint 10 peer warnings from eslint-config-next are harmless.
- [ ] T2 Step 1, background: CV upload (unpdf) + paste-text path, `lib/cv` parser (sections, education, companies, skills, phone dropped), answers form, "What we read" confirm/edit screen, API routes, parser unit tests, fictional sample CV in `public/sample-cv.pdf` + "Try sample CV" button.
- [ ] T3 Database: curate 30 to 40 real Indian startups with 1 to 3 founders each into `data/seed/startups.json` + `data/seed/selection.csv` from allowed public sources only (each fact sourced), zod-validated seed loader, `/data` explorer table.
- [ ] T4 Steps 2 + 3, matching: `lib/match` (normalisation, weights.ts, features, evidence, template reasons), compute/list API, `/people` ranked table with chips + filters, profile sheet and `/people/[id]`, truthfulness tests.
- [ ] T5 Step 4, drafts + test send: `lib/draft` template from evidence with `facts_used`, optional Ollama rewrite + validator, `/drafts` three-pane editor, `lib/mail` transports (ethereal/mailpit/gmail) + guardrails from PLAN section 8 with tests, test-send route + outreach event.
- [ ] T6 Step 5, pipeline: outreach rows/events, statuses, follow-up-due rule, `/pipeline` board + table toggle, notes/next step/timeline.
- [ ] T7 Email finder: `lib/emailfind` (patterns incl. Indian name cases, corroboration, MX + provider, confidence + bands, optional Reacher adapter), `pnpm emails:find` run on the sample, results in profile view (masked when hosted) and stats in `/data`, record measured numbers in `docs/NOTES.md`.
- [ ] T8 Polish + README: UI polish list from PLAN section 10, empty states, end-to-end manual run of all 5 steps, README (local setup with Homebrew Postgres or docker, env vars, architecture, guardrails), fresh-clone check.
- [ ] T9 Deploy prep: Vercel + Neon config and instructions, hosted-mode masking, rate limits checked; actual deploy only with Ritik's accounts (stop and ask him, don't create accounts).
- [ ] T10 Methodology Doc: `docs/METHODOLOGY.md` with the 9 headings from PLAN section 13 using real numbers from `docs/NOTES.md`, plus `docs/FORM-NOTE.md`.
