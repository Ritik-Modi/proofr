// `pnpm emails:find`: generates and scores email candidates for every founder
// (PLAN.md section 6, steps 1 to 4 and 6) and upserts `email_candidates`.
// DNS (MX) lookups only, one per domain; never connects to a mail server.
import "dotenv/config";
import { getDb } from "@/db";
import { BAND_LABEL, BANDS, MX_PROVIDER_IDS } from "@/lib/emailfind";
import { runEmailFinder } from "@/lib/emailfind/run";

async function main() {
  const db = getDb();
  const r = await runEmailFinder(db, { log: (l) => console.log(l) });
  const s = r.stats;
  console.log(`Founders: ${r.founders} (${r.skippedOptOut} opted out, skipped). Published addresses: ${r.published}. Domains with a corroborated format: ${r.corroboratedDomains}.`);
  console.log(`Candidates: ${s.candidates} written (${r.removed} stale removed), ${(s.candidates / Math.max(1, r.founders)).toFixed(1)} per founder.`);
  console.log(`Domains: ${s.domains}, with MX ${s.domainsWithMx}. Providers: ${[...MX_PROVIDER_IDS, "unknown" as const].map((p) => `${p} ${s.providers[p]}`).join(", ")}.`);
  console.log(`Founders by best band: ${BANDS.map((b) => `${BAND_LABEL[b]} ${s.foundersByBand[b]}`).join(", ")}.`);
  console.log(`Candidates by band: ${BANDS.map((b) => `${BAND_LABEL[b]} ${s.candidatesByBand[b]}`).join(", ")}.`);
  console.log(`Not SMTP-probed (catch-all unknown): ${s.notProbed}.`);
  const failed = [...r.mx.values()].filter((m) => m.ok === null);
  if (failed.length) console.warn(`MX lookup failed for: ${failed.map((m) => `${m.domain} (${m.error})`).join(", ")}`);
  const noMx = [...r.mx.values()].filter((m) => m.ok === false);
  if (noMx.length) console.log(`No MX: ${noMx.map((m) => m.domain).join(", ")}`);
  await db.$client.end();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
