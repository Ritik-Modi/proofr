# Walkthrough cheat sheet

Demo order (about 5 min): `/` → **Get started** → **Try sample CV** → confirm → `/people` (top row: Aseem Gupta, SuperKalam, 69.7, "Also worked at Razorpay; builds with TypeScript like you") → profile sheet → **Draft email** → **Send test to me** (Ethereal preview) → `/pipeline` → **Mark sent** → `/data`.

Numbers to know: 34 startups, 71 founders, 112 sourced facts, 73 candidates scored, 566 email candidates, 34/34 domains with MX, 32 on Google Workspace, all 71 founders "guess", 225 tests.

**1. Why rules and not an LLM for parsing, ranking and writing?**
Rules are free on any host, run in milliseconds, and every output can be explained line by line. The brief asked for no keys and a frugal build. The LLM is an optional local rewrite behind a validator: `src/lib/cv/parse-cv.ts`, `src/lib/match/weights.ts`, `src/lib/draft/validate.ts`.

**2. How do the reasons stay true?**
Each feature returns evidence `{type, userFact, personFact, sourceUrl}`, and the reason is filled from fixed templates using only that evidence (`src/lib/match/reasons.ts`). `src/lib/match/__tests__/reasons.test.ts` checks every reason for all 71 founders against confirmed facts and stored records.

**3. How does the email avoid making things up?**
It has five slots, and each is filled from one source: you, shared evidence or the startup record. Every slot is saved as `facts_used` and shown beside the editor (`src/lib/draft/template.ts`). With no shared evidence the email has no "we both". This is tested in `src/lib/draft/__tests__/template.test.ts`.

**4. How do the send guardrails work?**
`sendTestEmail(draftId)` takes no recipient; the address is always `TEST_RECIPIENT`, which must be allowlisted (`src/lib/mail/send.ts`). `checkRecipient` in `src/lib/mail/guard.ts` re-reads startup domains, candidates and published addresses on every send. It also adds the `[TEST]` prefix and banner and enforces 20 sends per 24 hours. Tested in `src/lib/mail/__tests__/`.

**5. Why no login?**
An anonymous httpOnly cookie maps each browser to one profile (`src/proxy.ts`, `src/lib/session.ts`). Reviewers try it in one click and never see each other's data. A real product needs auth before it holds real outreach.

**6. How did you source data without breaking terms?**
I used individual YC pages (robots.txt allows `/companies/<slug>`), own sites, 4 articles and the GitHub API, read slowly. Nothing came from LinkedIn and friends, and every fact has a source URL. `src/lib/seed/__tests__/startups-json.test.ts` fails on banned sites; the log is in `docs/NOTES.md` → Dataset.

**7. Why is every founder only a "guess"?**
No page published an address, so nothing could be corroborated, and I didn't SMTP-probe founders (port 25, IP reputation, and the brief says don't contact them). Pattern + MX tops out at 40, which is honest. See `src/lib/emailfind/score.ts`, and the profile view masks addresses in production (`src/lib/emailfind/mask.ts`).

**8. What does it cost per 1,000 founders?**
$0 for pattern + MX, ~$6–10 self-hosted Reacher, and ~$10–17 for the waterfall with a paid verifier only for catch-all or unknown domains. Vendor prices were read 6 Dec 2026 and are estimates. The real cost is 50 to 80 hours of curation (`docs/NOTES.md` → Cost per 1,000).

**9. How does the pipeline know a follow-up is due?**
`follow_up_due` is never stored. `effectiveStatus()` in `src/lib/outreach/status.ts` reads a `sent` row as due 5 days after the last `marked_sent` event, at read time, with no cron. Allowed moves are a `TRANSITIONS` table; anything else returns 409.

**10. What would you do next?**
First, founder opt-in, so addresses come from consent instead of guesses. Then Gmail OAuth for reply tracking, bounce feedback to tune pattern priors, learned weights from reply rate per reason type, and daily send caps. Details are in `docs/METHODOLOGY.md` → Beyond the product.

Backup questions:
- *Why Postgres + Drizzle?* It's my stack, gives a typed schema and plain SQL migrations (`src/db/schema.ts`, `drizzle/`), and runs the same locally and on Neon (`src/db/index.ts`, `prepare: false` for the pooler).
- *What's weakest?* The CV parser on odd layouts (mitigated by the confirm screen), the YC-skewed dataset, and Ollama and Reacher being tested only with mocks.
- *What did the AI do vs you?* Agents wrote most of the code and drafted the dataset entries from public pages. I wrote and approved the plan, made the calls, and reviewed the output; every fact can be checked through its URL.
