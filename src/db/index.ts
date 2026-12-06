// One postgres.js client for the whole app, created on first use so that
// importing this module (e.g. during `next build`) never needs a database.
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = ReturnType<typeof createDb>;

function createDb(url: string) {
  // prepare: false keeps it compatible with pooled connections (Neon pooler).
  const client = postgres(url, { prepare: false, max: 5 });
  return drizzle(client, { schema });
}

// Cached on globalThis so Next.js dev hot reloads don't open new pools.
const globalForDb = globalThis as unknown as { __db?: Db };

export function getDb(): Db {
  if (!globalForDb.__db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
    globalForDb.__db = createDb(url);
  }
  return globalForDb.__db;
}

export { schema };
