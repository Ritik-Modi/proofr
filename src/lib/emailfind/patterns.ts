// Email local-part patterns in the PLAN.md section 6 order, with the prior
// (confidence points) each one starts with. first@ is the most common format
// at small startups, first.last@ next; the rest are 5 to 15.
import type { NameParts } from "./names";
import { spellingVariants } from "./names";

export const PATTERNS = [
  { id: "first", prior: 30, example: "priya@" },
  { id: "first.last", prior: 25, example: "priya.sharma@" },
  { id: "firstlast", prior: 15, example: "priyasharma@" },
  { id: "f.last", prior: 12, example: "p.sharma@" },
  { id: "flast", prior: 10, example: "psharma@" },
  { id: "first_last", prior: 8, example: "priya_sharma@" },
  { id: "last", prior: 6, example: "sharma@" },
  { id: "first.l", prior: 5, example: "priya.s@" },
] as const;

export type PatternId = (typeof PATTERNS)[number]["id"];
export const PATTERN_IDS = PATTERNS.map((p) => p.id) as PatternId[];

/** Prior for alternative forms (joined multi-part surname, spelling variants). */
export const ALT_PRIOR = 5;

export function priorOf(id: PatternId): number {
  return PATTERNS.find((p) => p.id === id)!.prior;
}

type LocalParts = { first: string | null; firstInitial: string | null; last: string | null; lastInitial: string | null };

/** The local part a pattern gives for a name, or null if the name lacks a needed part. */
export function applyPattern(id: PatternId, n: LocalParts): string | null {
  const { first, firstInitial: fi, last, lastInitial: li } = n;
  switch (id) {
    case "first":
      return first;
    case "first.last":
      return first && last ? `${first}.${last}` : null;
    case "firstlast":
      return first && last ? `${first}${last}` : null;
    case "f.last":
      return fi && last ? `${fi}.${last}` : null;
    case "flast":
      return fi && last ? `${fi}${last}` : null;
    case "first_last":
      return first && last ? `${first}_${last}` : null;
    case "last":
      return last;
    case "first.l":
      return first && li ? `${first}.${li}` : null;
  }
}

export type GeneratedCandidate = {
  address: string;
  localPart: string;
  pattern: PatternId;
  /** Starting confidence for this pattern (before MX, corroboration, SMTP). */
  prior: number;
  /** Why this local part, e.g. "Joined surname" (empty for the main form). */
  notes: string[];
};

export type GenerateOptions = {
  /** Add spelling variants of the first name (first@ only). Off by default. */
  spellingVariants?: boolean;
};

/**
 * Every candidate address for a name at a domain, highest prior first, no
 * duplicates (if two patterns give the same address, the higher prior wins).
 */
export function generateCandidates(name: NameParts, domain: string, opts: GenerateOptions = {}): GeneratedCandidate[] {
  const d = domain.trim().toLowerCase().replace(/^www\./, "");
  const out = new Map<string, GeneratedCandidate>();
  const add = (local: string | null, pattern: PatternId, prior: number, notes: string[]) => {
    if (!local) return;
    const address = `${local}@${d}`;
    const prev = out.get(address);
    if (!prev || prev.prior < prior) out.set(address, { address, localPart: local, pattern, prior, notes });
  };

  for (const p of PATTERNS) add(applyPattern(p.id, name), p.id, p.prior, []);

  if (name.lastJoined) {
    const alt = { ...name, last: name.lastJoined };
    for (const id of ["first.last", "firstlast"] as const) {
      add(applyPattern(id, alt), id, ALT_PRIOR, ["Full multi-part surname"]);
    }
  }
  if (opts.spellingVariants && name.first) {
    for (const v of spellingVariants(name.first)) add(v, "first", ALT_PRIOR, [`Spelling variant of "${name.first}"`]);
  }

  return [...out.values()].sort((a, b) => b.prior - a.prior || PATTERN_IDS.indexOf(a.pattern) - PATTERN_IDS.indexOf(b.pattern));
}
