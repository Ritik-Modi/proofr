// Scores every candidate and ranks them. Pure: same facts + same candidates
// always give the same order.
import { dedupeFacts } from "@/lib/cv";
import { SCORERS } from "./features";
import { buildReason, sortEvidence } from "./reasons";
import type { Candidate, MatchResult, ScoredEvidence, UserFact } from "./types";
import { FEATURES, type Feature } from "./weights";

/** Only confirmed facts count, deduped by (kind, normalized) across CV, answers and manual edits. */
export function prepareFacts<T extends UserFact & { confirmed: boolean }>(facts: T[]): UserFact[] {
  return dedupeFacts(facts.filter((f) => f.confirmed)).map(({ kind, value, normalized }) => ({ kind, value, normalized }));
}

export function scoreCandidate(facts: UserFact[], c: Candidate): Omit<MatchResult, "rank"> {
  const features = {} as Record<Feature, number>;
  const all: ScoredEvidence[] = [];
  for (const f of FEATURES) {
    const result = SCORERS[f](facts, c);
    features[f] = result.points;
    all.push(...result.evidence);
  }
  const score = Math.round(FEATURES.reduce((sum, f) => sum + features[f], 0) * 10) / 10;
  const sorted = sortEvidence(all);
  return {
    personId: c.person.id,
    score,
    features,
    evidence: sorted.map(({ type, userFact, personFact, sourceUrl }) => ({ type, userFact, personFact, sourceUrl })),
    reason: buildReason(sorted, c),
  };
}

/**
 * Tie-breaks (PLAN.md section 7): score, then a published hiring signal, then
 * the newer startup (founding year stands in for funding recency, which the
 * dataset doesn't store as a date), then name and id so the order is stable.
 */
function compare(a: { r: Omit<MatchResult, "rank">; c: Candidate }, b: { r: Omit<MatchResult, "rank">; c: Candidate }): number {
  return (
    b.r.score - a.r.score ||
    Number(Boolean(b.c.startup.hiringSignal)) - Number(Boolean(a.c.startup.hiringSignal)) ||
    (b.c.startup.foundedYear ?? 0) - (a.c.startup.foundedYear ?? 0) ||
    a.c.person.fullName.localeCompare(b.c.person.fullName) ||
    a.c.person.id.localeCompare(b.c.person.id)
  );
}

export function rankCandidates(facts: UserFact[], candidates: Candidate[]): MatchResult[] {
  return candidates
    .map((c) => ({ c, r: scoreCandidate(facts, c) }))
    .sort(compare)
    .map(({ r }, i) => ({ ...r, rank: i + 1 }));
}
