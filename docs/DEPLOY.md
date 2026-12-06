# Deploying the hosted demo (Vercel Hobby + Neon Free)

This is the checklist for putting Common Ground online at $0. You need a GitHub account, a Neon account and a Vercel account. Nothing here needs an API key. Real connection strings and passwords go only into your shell, your local `.env` and the Vercel dashboard. Never paste them into the repo, a doc, a commit or a chat.

What runs where:

| Piece | Where it runs |
|---|---|
| Next.js app (pages + API routes) | Vercel Functions (Node.js runtime) |
| Database | Neon Postgres, reached through the **pooled** URL |
| Migrations, seed, email finder | Your laptop, once, against Neon |
| Test send | Ethereal from the Vercel function (never delivers; gives a preview link) |
| MX lookups | Only in `pnpm emails:find` on your laptop. The results are stored in `email_candidates`, so the hosted app makes no DNS lookups and reads no local files at request time. |

## 1. Create the Neon database

1. Sign in at <https://console.neon.tech> and create a project, e.g. `common-ground`, Postgres 17.
2. Region: pick the one closest to the Vercel function region. Vercel's default function region is Washington, D.C. (`iad1`), so **AWS US East 1 (N. Virginia)** keeps each query fast. If you prefer Asia, pick **AWS Asia Pacific 1 (Singapore)** and later set the Vercel function region to Singapore (`sin1`) in step 4.
3. Open **Connect** on the project dashboard. Copy two connection strings for the default database (`neondb`) and role:
   - **Pooled**: with "Connection pooling" switched on. The host contains `-pooler`, e.g. `postgresql://<role>:<password>@ep-xxxx-pooler.<region>.aws.neon.tech/neondb?sslmode=require&channel_binding=require`. The app uses this one.
   - **Direct**: with pooling switched off (same host without `-pooler`). Migrations use this one.

Both strings already carry `sslmode=require` (and `channel_binding=require`). Keep them as they are: the driver reads TLS settings from the URL. The app's driver is set up for the pooler (`prepare: false`, small pool, short idle timeout on Vercel; see `src/db/index.ts`).

## 2. Migrate, seed and find emails from your laptop

Run this in a terminal from the repo root. The variables live only in this shell session, so they never touch `.env` or the repo. Shell variables win over `.env` (dotenv never overrides them), so your local database is not touched.

```bash
# paste your own strings between the quotes; the leading space keeps them out of zsh history
# if `setopt HIST_IGNORE_SPACE` is on
 export DATABASE_URL='<pooled connection string>'
 export DATABASE_URL_UNPOOLED='<direct connection string>'

pnpm db:migrate     # drizzle-kit uses DATABASE_URL_UNPOOLED when set: 4 migrations
pnpm db:seed        # 34 startups, 71 founders, 112 experiences
pnpm emails:find    # 566 candidates for 71 founders; DNS MX lookups only, from your laptop

unset DATABASE_URL DATABASE_URL_UNPOOLED
```

Expected output: `db:seed` prints `Validated .../startups.json: 34 startups, 71 founders.` and `emails:find` prints `Candidates: 566 written` and `Domains: 34, with MX 34`. All three commands are safe to re-run. Re-run `db:seed` and `emails:find` whenever `data/seed/startups.json` changes. Re-run `db:migrate` after any new file in `drizzle/`.

## 3. Push the repo to GitHub

1. Create an **empty private or public repository** on GitHub, e.g. `common-ground` (no README, no license, so the first push is clean).
2. Before pushing, check that nothing secret is tracked:

   ```bash
   git ls-files | grep -E '^\.env' # only .env.example should print
   git grep -nE 'postgres(ql)?://[^@ ]+:[^@ ]+@' | grep -v 'proofr:proofr@localhost' | grep -v '<role>:<password>' # should print nothing
   git grep -nE 'neon\.tech|npg_' -- ':!docs/DEPLOY.md' # should print nothing (Neon hosts and passwords)
   ```

3. Add the remote and push `main`:

   ```bash
   git remote add origin git@github.com:<you>/common-ground.git
   git push -u origin main
   ```

4. Replace `<this repo>` in `README.md` with the GitHub URL and push again.

## 4. Create the Vercel project

1. Sign in at <https://vercel.com> with GitHub (Hobby plan). **Add New → Project → Import** the repo. Vercel's Hobby plan can only import repos owned by your personal account, not an organisation.
2. Framework preset: **Next.js** (auto-detected). Leave build command, output directory and install command on their defaults. No `vercel.json` is needed.
3. Environment variables (scope: Production, and Preview if you want previews to work):

   | Name | Value | Why |
   |---|---|---|
   | `DATABASE_URL` | the **pooled** Neon string | The app's only required variable. |
   | `HOSTED` | `1` | Masks guessed founder emails as `a****@domain` on the server. Production masks anyway; this makes it explicit. |
   | `MAIL_TRANSPORT` | `ethereal` | Test sends go to Ethereal and show a preview link. Nothing is delivered to anyone. |
   | `ENABLE_EXPERIMENTAL_COREPACK` | `1` | Makes Vercel install with the `pnpm@12.26.0` pinned in `package.json` instead of guessing pnpm 9/10 from the lockfile. |

   Leave `TEST_RECIPIENT` and `ALLOWED_TEST_RECIPIENTS` unset on the hosted demo. With Ethereal the app then uses `test-recipient@example.com`, which is safe because Ethereal never delivers. The sidebar shows the recipient to every visitor, so if you do set your own address, use one you are happy to show.

   Do not set `OLLAMA_URL` or `REACHER_URL` on Vercel: both are local-only.
4. Settings → **Build and Deployment → Node.js Version**: choose **26.x** (what the app was built and tested on). 24.x should also work but was not tested.
5. If you chose a Singapore Neon project: Settings → **Functions → Function Region** → Singapore (`sin1`).
6. Deploy (or **Deployments → … → Redeploy** after changing env vars; env changes only apply to new deployments).

`metadataBase` for the Open Graph image comes from Vercel's own `VERCEL_PROJECT_PRODUCTION_URL`, so no URL variable is needed.

### Optional: Gmail to your own inbox

Only if you want a real-inbox receipt in a demo recording. Prefer doing this **locally** (in `.env`) rather than on the public site: the rate limit is 20 test sends per session per 24 hours, and anyone can open a new session, so a public Gmail transport lets strangers fill your inbox and use up Gmail's sending quota. If you still set it on Vercel, set all five and redeploy, then switch back to `ethereal` afterwards:

| Name | Value |
|---|---|
| `MAIL_TRANSPORT` | `gmail` |
| `GMAIL_USER` | your Gmail address |
| `GMAIL_APP_PASSWORD` | a Google app password (needs 2-step verification), mark it **Sensitive** |
| `TEST_RECIPIENT` | your own address |
| `ALLOWED_TEST_RECIPIENTS` | the same address |

## 5. Smoke test the deployment

### Automated (from your laptop)

```bash
SMOKE_EXPECT_MASKED=1 pnpm smoke https://<your-project>.vercel.app
```

It runs the whole flow over HTTP as a new anonymous session and stops with exit code 1 at the first failure: download `/sample-cv.pdf` from the deployment and upload it, answers, confirm, compute and list matches, open the top profile (checks the email candidates are masked), draft the top 2, one test send (only if the app reports the Ethereal transport; otherwise it is skipped), mark that row sent, check the 4 progress steps, and render every page. Use the production URL: preview URLs sit behind Vercel's Deployment Protection login and return 401.

The first request after a quiet spell is slower (Vercel cold start plus Neon waking from scale-to-zero, a few seconds). The test send takes 3 to 5 s because the first send on each function instance creates an Ethereal account.

### By hand in a browser (incognito)

1. `/`: the landing page shows 34 startups and 71 founders. **Get started**.
2. **Step 1** `/start`: **Try sample CV** → "What we read" fills with Aarav Mehta's education (MNIT Jaipur), companies (Razorpay, Pixelcraft Labs) and skills. Answer the 3 questions, **Confirm**. The sidebar ticks step 1.
3. **Step 2** `/people`: "71 founders ranked for you"; the top rows have connection chips (e.g. Razorpay, TypeScript). Try a sector filter.
4. **Step 3**: click a row; the profile sheet shows the company card, experience, "What you have in common" with source links, and email candidates **masked** (`a****@domain`) with a "guess" badge.
5. **Step 4**: **Draft email** → `/drafts?person=…`. Edit the subject, **Save**, **Send test to me** → toast and an Ethereal preview link; open it and check the `[TEST]` subject and the banner naming the founder.
6. **Step 5** `/pipeline`: the card is in "Test sent"; open it, **Mark sent**, add a note and a next step. The sidebar shows 4/4.
7. `/data`: the table, founder cards with source links and the "Founder emails" card.

## 6. Wiping visitor data

All of a visitor's data hangs off one `profiles` row (facts, matches, drafts, outreach, events cascade). The seed data (startups, people, experiences, email candidates) is never touched by these. Run them in the Neon console's **SQL Editor**:

```sql
-- one session: the value of the proofr_sid cookie (browser devtools → Application → Cookies),
-- or the "Session …" id printed at the end of `pnpm smoke`
delete from profiles where session_id = '<session uuid>';

-- every session older than 7 days
delete from profiles where created_at < now() - interval '7 days';

-- every visitor's data (keeps the seeded startups and founders)
delete from profiles;
```

Clearing the cookie in your own browser only starts a new session; the old rows stay until you delete them.

## 7. Free-tier limits to watch

Figures read from the vendors' docs on 6 Dec 2026 ([Neon plans](https://neon.com/docs/introduction/plans), [Vercel limits](https://vercel.com/docs/limits), [Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines)).

| Limit | Free allowance | What this app uses |
|---|---|---|
| Neon storage | 1 GB per project (older docs said 0.5 GB) | ~10 MB with the seed data and email candidates; each session adds tens of KB (71 match rows plus a few drafts). Wipe old sessions if it ever grows. |
| Neon compute | 100 CU-hours per project per month, scale to zero after 5 min idle | The compute sleeps when nobody uses it. At the smallest size (0.25 CU) that is ~400 awake hours a month, far more than a review period needs. |
| Neon egress | 5 GB per project per month | Responses are small JSON; not a concern. |
| Vercel function duration | 300 s default and max on Hobby | Slowest route is the test send (3 to 5 s). Heavy routes set `maxDuration = 30`. |
| Vercel request body | 4.5 MB per function request | CV uploads are capped at 4 MB (`MAX_CV_BYTES`), checked before parsing. |
| Vercel Active CPU | 4 hours per month | Only CPU time counts, not time waiting on Neon or SMTP. A full smoke run is a few hundred ms of CPU. |
| Vercel invocations | 1,000,000 per month | One run of the flow is ~30 requests. |
| Vercel runtime logs | kept 1 hour on Hobby | Check logs right after a failed smoke run. |

If Vercel pauses a Hobby team for going over an allowance, the site stays down until the next 30-day cycle and you have to restore it by hand, so keep an eye on **Usage** in the Vercel dashboard during the review window.

## 8. Troubleshooting

- `DATABASE_URL is not set` in the function logs: the variable is missing in that environment (Production vs Preview), or you did not redeploy after adding it.
- `password authentication failed` / `CHANNEL_BINDING_REQUIRED`: the string was cut when pasting; copy it again from **Connect**.
- Every page loads but `/people` says nothing is ranked: the seed did not run against this database. Repeat step 2 with the same pooled string.
- Profiles say "Not looked up yet (run pnpm emails:find)": step 2's `pnpm emails:find` did not run against this database.
- Test send says disabled: `MAIL_TRANSPORT` is `gmail` or `mailpit` without `TEST_RECIPIENT` and `ALLOWED_TEST_RECIPIENTS`. Set `ethereal` or both variables, then redeploy.
- Install fails on Vercel with a pnpm version error: check `ENABLE_EXPERIMENTAL_COREPACK=1` is set, or remove it to let Vercel use pnpm 10 from the lockfile.
