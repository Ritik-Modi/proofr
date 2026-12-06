// Seed stub. T3 replaces this with the zod-validated loader for
// data/seed/startups.json. For now it only checks the database is reachable.
import "dotenv/config";
import postgres from "postgres";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
  const sql = postgres(url, { max: 1 });
  const [{ count }] = await sql<{ count: string }[]>`select count(*)::text as count from startups`;
  console.log(`Seed stub: database reachable, startups table has ${count} rows. Nothing seeded yet.`);
  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
