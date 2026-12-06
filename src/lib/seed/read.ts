// Reads and validates data/seed/startups.json. Shared by `pnpm db:seed` and the dataset test.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { seedFileSchema, type SeedStartup } from "./schema";

export const SEED_FILE = path.join(process.cwd(), "data", "seed", "startups.json");

export async function readSeedFile(file = SEED_FILE): Promise<SeedStartup[]> {
  const raw: unknown = JSON.parse(await readFile(file, "utf8"));
  const parsed = seedFileSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Invalid seed file ${file}:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}
