// One place that turns any fact value into its `normalized` key. CV parsing,
// answers, manual edits and (later) startup/founder records all go through
// this, so "Next", "nextjs" and "Next.js" compare equal in matching.
import type { FACT_KINDS } from "@/db/schema";
import { COLLEGES } from "./dictionaries/colleges";
import { CITIES, SECTORS, STAGE_TERMS, type Term } from "./dictionaries/places";
import { SKILLS } from "./dictionaries/skills";
import { matchEntries, slugify } from "./text";

export type FactKind = (typeof FACT_KINDS)[number];
export type ParsedFact = { kind: FactKind; value: string; normalized: string };

const LEGAL_SUFFIX =
  /[\s,]+(pvt\.?|private|ltd\.?|limited|llp|inc\.?|llc|corp\.?|corporation|co\.?|gmbh)+\.?$/i;

/** "Pixelcraft Labs Pvt Ltd" -> "pixelcraft-labs". */
export function normalizeCompany(name: string): string {
  let n = name.trim();
  for (let i = 0; i < 3; i++) n = n.replace(LEGAL_SUFFIX, "").trim();
  return slugify(n);
}

/** Exact lookup by id, name or alias; falls back to a whole-word match for longer text. */
function lookup<T extends Term>(value: string, entries: readonly T[], allowContains = true): T | undefined {
  const key = slugify(value);
  const exact = entries.find(
    (e) => e.id === key || slugify(e.name) === key || e.aliases.some((a) => slugify(a) === key),
  );
  if (exact || !allowContains) return exact;
  const hits = matchEntries(value, entries);
  return hits.length === 1 ? hits[0] : undefined;
}

function skillTerms(): Term[] {
  return SKILLS.map((s) => ({ id: s.id, name: s.name, aliases: [...s.aliases, ...(s.looseAliases ?? [])] }));
}

/**
 * Canonical display value and `normalized` key for a fact. Known dictionary
 * entries map to their id (skill "Next" -> "nextjs", college "JECRC" ->
 * "jecrc-university", city "Bangalore" -> "bengaluru"); anything else is a slug.
 */
export function normalizeFact(kind: FactKind, rawValue: string): ParsedFact {
  const value = rawValue.replace(/\s+/g, " ").trim();
  let term: Term | undefined;
  switch (kind) {
    case "skill":
      term = lookup(value, skillTerms(), false);
      break;
    case "education":
      term = lookup(value, COLLEGES);
      break;
    case "interest":
      term = lookup(value, SECTORS, false);
      break;
    case "location":
    case "hometown":
      term = lookup(value, CITIES, false);
      break;
    case "stage":
      term = lookup(value, STAGE_TERMS, false);
      break;
    case "company":
      return { kind, value, normalized: normalizeCompany(value) };
    case "activity":
      break;
  }
  if (term) return { kind, value: term.name, normalized: term.id };
  return { kind, value, normalized: slugify(value) };
}

/** Drops facts with the same kind + normalized key, keeping the first. */
export function dedupeFacts<T extends { kind: string; normalized: string }>(facts: T[]): T[] {
  const seen = new Set<string>();
  return facts.filter((f) => {
    const key = `${f.kind}:${f.normalized}`;
    if (!f.normalized || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
