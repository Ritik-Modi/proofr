import "dotenv/config";
import { defineConfig } from "drizzle-kit";

// Migrations prefer Neon's direct (unpooled) URL when it is set, because DDL
// is safer on a direct connection than through the transaction pooler.
// Locally only DATABASE_URL is set and is used as is.
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "" },
  strict: true,
  verbose: true,
});
