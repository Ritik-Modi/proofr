// `pnpm db:seed`: validates data/seed/startups.json with zod and upserts it
// into DATABASE_URL. Safe to run repeatedly (see src/lib/seed/load.ts).
import "dotenv/config";
import { getDb } from "@/db";
import { loadSeed, readSeedFile, SEED_FILE } from "@/lib/seed";

async function main() {
  const list = await readSeedFile();
  const founders = list.reduce((n, s) => n + s.founders.length, 0);
  console.log(`Validated ${SEED_FILE}: ${list.length} startups, ${founders} founders.`);

  const db = getDb();
  const r = await loadSeed(db, list);
  console.log(
    `Startups: ${r.startups.inserted} inserted, ${r.startups.updated} updated. ` +
      `People: ${r.people.inserted} inserted, ${r.people.updated} updated, ${r.people.deleted} deleted. ` +
      `Experiences: ${r.experiences} written.`,
  );
  if (r.orphanSlugs.length) {
    console.warn(`Not in the seed file any more (left in place): ${r.orphanSlugs.join(", ")}`);
  }
  await db.$client.end();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
