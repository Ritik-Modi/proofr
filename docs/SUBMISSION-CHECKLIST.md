# Submission checklist (Mon 7 Dec 2026)

Deadline 6:00 PM IST. **Target: submitted by 3:30 PM IST.** Calls at 11:00 AM and 4:00 PM IST are blocked, so finish the steps below before 11:00 or between the calls. Nothing below has been done yet: no remote, no deploy, no Doc, no form.

## Before 11:00 AM

1. **Secret check** (repo root). Each command should print only what the comment says:
   ```bash
   git status --short                                   # empty (everything committed)
   git ls-files | grep -E '^\.env'                      # only .env.example
   grep -v '^#' .env.example | grep -vE '^[A-Z_]+=$' | grep -v '^$'   # empty: no values in the example
   git grep -nE 'postgres(ql)?://[^@ ]+:[^@ ]+@' | grep -v 'proofr:proofr@localhost' | grep -v '<role>:<password>'   # empty
   git grep -nE 'neon\.tech|npg_' -- ':!docs/DEPLOY.md' # empty
   git log -p -- . ':!docs/SUBMISSION-CHECKLIST.md' | grep -inE 'app_password=.+|GMAIL_APP_PASSWORD=[^ ]|api[_-]?key=|secret=[^ $]' | head   # empty
   ```
2. **Create the GitHub repo and push.** Create an empty repo (no README or licence), e.g. `common-ground`. Then:
   ```bash
   git remote add origin git@github.com:Ritik-Modi/common-ground.git
   git push -u origin master
   ```
   The local branch is `master`. Rename with `git branch -m master main` first if you want `main`.
3. **Fix the README:** replace `<this repo>` with the GitHub URL, and update the test count line from "222 Vitest tests in 19 files" to **225 in 20 files** (current `pnpm test`). Commit and push.
4. **Deploy per [docs/DEPLOY.md](DEPLOY.md):**
   - Neon project, then copy the pooled and direct strings.
   - Run `pnpm db:migrate && pnpm db:seed && pnpm emails:find` with the strings exported in your shell only. Expect 34 / 71 / 566.
   - Import the repo into Vercel and set the env vars `DATABASE_URL` (pooled), `HOSTED=1`, `MAIL_TRANSPORT=ethereal` and `ENABLE_EXPERIMENTAL_COREPACK=1`. Choose Node 26.x.
   - Deploy, then run `SMOKE_EXPECT_MASKED=1 pnpm smoke https://<project>.vercel.app`. All steps should pass.
   - Click through all 5 steps once in incognito (DEPLOY.md section 5).

## Between the calls (about 12:30 to 3:30 PM)

5. **Take the screenshots** listed in the README into `docs/screenshots/` (landing, start, people, profile, drafts, pipeline, data). Commit and push.
6. **Fresh clone test:**
   ```bash
   cd /tmp && rm -rf cg-check && git clone <github url> cg-check && cd cg-check
   createdb proofr_check && cp .env.example .env   # set DATABASE_URL=postgres://ritikmodi@localhost:5432/proofr_check
   pnpm i </dev/null && pnpm db:migrate && pnpm db:seed && pnpm emails:find
   pnpm typecheck && pnpm lint && pnpm test && pnpm build
   cd /tmp && rm -rf cg-check && dropdb proofr_check
   ```
7. **Fill the placeholders** in `docs/METHODOLOGY.md` (`grep -n PLACEHOLDER docs/METHODOLOGY.md`): hosted URL, GitHub URL, hours spent, screenshots, smoke result on the hosted URL, Vercel install status, and anything that broke. Read the whole doc once as a reviewer would. Commit and push.
8. **Google Doc:**
   - Create a new Google Doc titled "Common Ground: Methodology (Ritik Modi)".
   - Paste `docs/METHODOLOGY.md`. To keep headings and tables, open the rendered file on GitHub and copy from the page, or use Docs' Markdown paste (Tools → Preferences → "Enable Markdown").
   - Check the 9 headings are in order: Approach; Data sourcing; Email-finding method; Matching and personalisation; Tools and AI used; Tech stack and architecture; Costs; Limitations and trade-offs; Beyond the product.
   - Paste in the screenshots.
   - Share → General access → **Anyone with the link → Viewer**.
   - Open the link in an incognito window to confirm it loads without sign-in.
9. **Tally form** (https://tally.so/r/KplXXz):
   - The tool: hosted URL (plus the GitHub link as a fallback).
   - GitHub repository: repo URL (public, or shared with the reviewers if private).
   - Methodology Doc: the Google Doc link.
   - Database and founder-email approach: paste the block from [docs/FORM-NOTE.md](FORM-NOTE.md).
   - Optional, beyond the product: paste the short paragraph from FORM-NOTE.md.
   - About you: name, portfolio (https://portfolio-lime-psi-25.vercel.app/), GitHub, LinkedIn, hours spent, and the short questions.
   - Submit, then screenshot the confirmation.
10. **3:30 PM: submitted.** After 4:00 PM, fix only if something is broken.

## After the review

- Wipe visitor sessions on Neon (SQL in DEPLOY.md section 6).
- Re-read [docs/WALKTHROUGH.md](WALKTHROUGH.md) before the walkthrough call.
