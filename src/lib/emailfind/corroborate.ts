// Pattern corroboration (PLAN.md section 6, step 3): if anyone at a domain
// has a published address and we know whose it is, the format it uses
// ("first.last", ...) is very likely the format for their co-founders too.
// Generic addresses (hello@, team@) say nothing about the format.
import type { NameParts } from "./names";
import { PATTERN_IDS, applyPattern, type PatternId } from "./patterns";

export const GENERIC_LOCAL_PARTS = new Set([
  "hello", "hi", "hey", "team", "info", "contact", "support", "help", "admin", "sales",
  "careers", "jobs", "hr", "founders", "press", "media", "partners", "billing", "legal",
  "privacy", "security", "office", "mail", "enquiry", "enquiries", "query", "care", "connect",
]);

export function splitAddress(address: string): { local: string; domain: string } | null {
  const m = /^([^@\s]+)@([^@\s]+\.[^@\s]+)$/.exec(address.trim().toLowerCase());
  return m ? { local: m[1].replace(/\+.*$/, ""), domain: m[2].replace(/^www\./, "") } : null;
}

export function isGenericAddress(address: string): boolean {
  const p = splitAddress(address);
  return !p || GENERIC_LOCAL_PARTS.has(p.local);
}

/** Which patterns, applied to this person's name, give exactly this local part. */
export function inferPatterns(localPart: string, name: NameParts): PatternId[] {
  const local = localPart.toLowerCase();
  const alt = name.lastJoined ? { ...name, last: name.lastJoined } : null;
  return PATTERN_IDS.filter((id) => applyPattern(id, name) === local || (alt && applyPattern(id, alt) === local));
}

export type PublishedAddress = {
  address: string;
  /** The owner's name, if the page says whose address it is. */
  name: NameParts | null;
  sourceUrl?: string | null;
};

export type DomainFormat = {
  domain: string;
  pattern: PatternId;
  /** Published addresses that use this pattern (the evidence). */
  from: string[];
  /** Other patterns seen on the same domain (disagreement lowers trust). */
  conflicts: PatternId[];
};

/**
 * The email format of each domain, from published personal addresses whose
 * owner is known. The pattern with most votes wins; on a tie, the one with the
 * higher prior. Domains with no usable address are absent from the result.
 */
export function inferDomainFormats(published: PublishedAddress[]): Map<string, DomainFormat> {
  const votes = new Map<string, Map<PatternId, string[]>>();
  for (const p of published) {
    const parts = splitAddress(p.address);
    if (!parts || !p.name || GENERIC_LOCAL_PARTS.has(parts.local)) continue;
    const ids = inferPatterns(parts.local, p.name);
    // A local part matching several patterns (e.g. single name: "first" and "last") is ambiguous; take the first.
    if (!ids.length) continue;
    const byPattern = votes.get(parts.domain) ?? new Map<PatternId, string[]>();
    byPattern.set(ids[0], [...(byPattern.get(ids[0]) ?? []), p.address.toLowerCase()]);
    votes.set(parts.domain, byPattern);
  }
  const out = new Map<string, DomainFormat>();
  for (const [domain, byPattern] of votes) {
    const ranked = [...byPattern.entries()].sort((a, b) => b[1].length - a[1].length || PATTERN_IDS.indexOf(a[0]) - PATTERN_IDS.indexOf(b[0]));
    const [pattern, from] = ranked[0];
    out.set(domain, { domain, pattern, from, conflicts: ranked.slice(1).map(([id]) => id) });
  }
  return out;
}
