// One postgres.js client for the whole app, created on first use so that
// importing this module (e.g. during `next build`) never needs a database.
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = ReturnType<typeof createDb>;

/**
 * Driver settings that work for local Postgres and for Neon's pooled URL.
 * - `prepare: false`: Neon's pooler (PgBouncer, transaction mode) can't keep
 *   named prepared statements across transactions.
 * - TLS comes from the URL: Neon URLs carry `sslmode=require` (and
 *   `channel_binding=require`), which postgres.js reads itself; local URLs
 *   have neither, so local stays plain TCP.
 * - On Vercel each function instance gets a small pool, closes idle
 *   connections quickly and waits a bit longer for a Neon compute that is
 *   waking up from scale-to-zero.
 */
export function clientOptions(env: Record<string, string | undefined> = process.env): postgres.Options<Record<string, never>> {
  const serverless = Boolean(env.VERCEL);
  return {
    prepare: false,
    max: serverless ? 3 : 5,
    idle_timeout: serverless ? 20 : undefined,
    max_lifetime: 60 * 30,
    connect_timeout: 15,
  };
}

function createDb(url: string) {
  const client = postgres(url, clientOptions());
  return drizzle(client, { schema });
}

// Cached on globalThis so Next.js dev hot reloads (and warm serverless
// invocations) reuse one pool.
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
