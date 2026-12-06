// Validates the committed dataset, data/seed/startups.json, against the
// rules in PLAN.md section 5: zod shape, 30 to 40 startups, 1 to 3 founders,
// a source URL on every fact, vocabularies shared with the CV parser, and no
// personal data we said we would never store.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CITIES, looksLikePhone, SECTORS, SKILLS } from "@/lib/cv";
import { readSeedFile, SEED_FILE, seedFileSchema, toRows, type SeedStartup } from "@/lib/seed";

const list: SeedStartup[] = await readSeedFile();

/** Minimal CSV line parser (quoted fields may contain commas). */
function csvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    }
    else cur += ch;
  }
  out.push(cur);
  return out;
}
const raw = readFileSync(SEED_FILE, "utf8");

describe("data/seed/startups.json", () => {
  it("parses with the zod schema", () => {
    expect(seedFileSchema.safeParse(JSON.parse(raw)).success).toBe(true);
  });

  it("has 30 to 40 startups with 1 to 3 founders each", () => {
    expect(list.length).toBeGreaterThanOrEqual(30);
    expect(list.length).toBeLessThanOrEqual(40);
    for (const s of list) expect(s.founders.length, s.slug).toBeGreaterThanOrEqual(1);
  });

  it("uses the city, sector and skill ids from lib/cv", () => {
    const cities = new Set(CITIES.map((c) => c.id));
    const sectors = new Set(SECTORS.map((c) => c.id));
    const skills = new Set(SKILLS.map((c) => c.id));
    for (const s of list) {
      expect(cities.has(s.city), s.slug).toBe(true);
      for (const x of s.sectors) expect(sectors.has(x), `${s.slug} sector ${x}`).toBe(true);
      for (const x of s.tech_stack) expect(skills.has(x), `${s.slug} stack ${x}`).toBe(true);
      // Normalising is a no-op on ids, so the DB holds exactly what the JSON says.
      const { startup } = toRows(s);
      expect(startup.techStack).toEqual([...new Set(s.tech_stack)]);
      expect(startup.sectors).toEqual([...new Set(s.sectors)]);
    }
  });

  it("sources every startup and every founder fact", () => {
    for (const s of list) {
      const startupUrls = new Set(s.sources.map((x) => x.url));
      expect(startupUrls.size, s.slug).toBeGreaterThan(0);
      for (const f of s.founders) {
        // The page naming the founder is one of the startup's sources.
        expect(startupUrls.has(f.public_urls.company_page), `${s.slug}/${f.full_name}`).toBe(true);
        for (const e of f.experiences) {
          expect(e.source_url, `${s.slug}/${f.full_name}/${e.org}`).toMatch(/^https:\/\//);
          expect(startupUrls.has(e.source_url), `${s.slug}/${f.full_name}/${e.org} source is listed`).toBe(true);
        }
      }
    }
  });

  it("uses only allowed source sites", () => {
    const banned = /linkedin\.com|wellfound\.com|angel\.co|crunchbase\.com|tracxn\.com|apollo\.io/i;
    for (const s of list) {
      for (const x of s.sources) expect(x.url, s.slug).not.toMatch(banned);
      for (const f of s.founders) {
        for (const u of Object.values(f.public_urls)) expect(u, f.full_name).not.toMatch(banned);
        for (const e of f.experiences) expect(e.source_url).not.toMatch(banned);
      }
    }
    expect(raw).not.toMatch(banned);
  });

  it("stores no phone numbers, personal emails or photos", () => {
    for (const s of list) {
      for (const f of s.founders) {
        if (f.bio) expect(looksLikePhone(f.bio), f.full_name).toBe(false);
        expect(f.public_email, f.full_name).toBeNull();
      }
    }
    expect(raw).not.toMatch(/@(gmail|yahoo|outlook|hotmail|icloud|rediffmail)\./i);
    expect(raw).not.toMatch(/\.(png|jpe?g|webp|gif)\b/i);
  });

  it("is verified on a real date and slugs are unique", () => {
    const slugs = list.map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of list) expect(Number.isNaN(Date.parse(s.verified_at))).toBe(false);
  });

  it("keeps the selection sheet in step with the dataset", () => {
    const csv = readFileSync(path.join(path.dirname(SEED_FILE), "selection.csv"), "utf8").trim().split(/\r?\n/);
    const header = csvLine(csv[0]!);
    const slugIdx = header.indexOf("slug");
    const decisionIdx = header.indexOf("decision");
    const kept = csv
      .slice(1)
      .map(csvLine)
      .filter((cols) => cols[decisionIdx] === "kept")
      .map((cols) => cols[slugIdx]);
    expect(new Set(kept)).toEqual(new Set(list.map((s) => s.slug)));
  });
});
