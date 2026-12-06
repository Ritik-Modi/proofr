// Reason strings that stay true (PLAN.md section 7). A reason is built from
// at most two evidence items through one fixed template per type. Slot values
// come from the evidence only, so every claim points at a fact both sides have.
// When the shared evidence is weak, a neutral line describes the startup from
// its own record and claims nothing about you.
import { REMOTE_ID } from "@/lib/cv";
import { cityName, sectorName } from "./labels";
import { SHARED_TYPES, type Candidate, type Reason, type ReasonSlot, type ScoredEvidence, type SharedType, type TypedEvidence } from "./types";
import { WEIGHTS } from "./weights";

type Clause = { text: string; slots: ReasonSlot[] };

/** Fixed template per shared evidence type. */
export const TEMPLATES: Record<SharedType, (e: TypedEvidence) => Clause> = {
  stack: (e) => ({ text: `Builds with ${e.personFact} like you`, slots: [{ type: "stack", value: e.personFact }] }),
  sector: (e) => ({
    text: `Works on ${e.personFact}, which you listed as an interest`,
    slots: [{ type: "sector", value: e.personFact }],
  }),
  education: (e) => ({ text: `Also studied at ${e.userFact}`, slots: [{ type: "education", value: e.userFact }] }),
  education_city: (e) => {
    const city = e.personFact.split(", ").at(-1)!;
    return { text: `Also studied in ${city}`, slots: [{ type: "education_city", value: city }] };
  },
  company: (e) => ({ text: `Also worked at ${e.userFact}`, slots: [{ type: "company", value: e.userFact }] }),
  location: (e) =>
    e.personFact === cityName(REMOTE_ID)
      ? { text: "Hires remote, which you're open to", slots: [{ type: "location", value: e.personFact }] }
      : { text: `Based in ${e.personFact}, where you want to work`, slots: [{ type: "location", value: e.personFact }] },
  stage: (e) => ({
    text: `${e.personFact} stage, which you're looking for`,
    slots: [{ type: "stage", value: e.personFact }],
  }),
};

const isShared = (e: TypedEvidence): e is TypedEvidence & { type: SharedType } =>
  (SHARED_TYPES as readonly string[]).includes(e.type);

/**
 * Orders evidence for display and reasons: by a fixed type priority (rarer,
 * more personal commonalities first: a shared college or employer says more
 * than a shared sector), then by points, keeping the scorer's order otherwise.
 */
export const TYPE_PRIORITY: TypedEvidence["type"][] = [
  "education",
  "company",
  "education_city",
  "stack",
  "sector",
  "stage",
  "location",
  "hiring",
  "role",
];
export function sortEvidence(evidence: ScoredEvidence[]): ScoredEvidence[] {
  return evidence
    .map((e, i) => ({ e, i }))
    .sort((a, b) => TYPE_PRIORITY.indexOf(a.e.type) - TYPE_PRIORITY.indexOf(b.e.type) || b.e.points - a.e.points || a.i - b.i)
    .map(({ e }) => e);
}

/** The top two shared items, preferring two different types over two of the same. */
export function pickTop(evidence: ScoredEvidence[]): ScoredEvidence[] {
  const shared = sortEvidence(evidence).filter(isShared);
  const first = shared[0];
  if (!first) return [];
  const second = shared.find((e) => e.type !== first.type) ?? shared[1];
  return second ? [first, second] : [first];
}

/** Lower-cases a sector name mid-sentence unless it starts with an acronym ("AI", "HR", "B2B"). */
function midSentence(name: string): string {
  return /^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name;
}

/** "Early-stage AI startup in Bengaluru, hiring engineers": from the startup's record only. */
export function fallbackReason(c: Candidate, hiringEngineers: boolean): Clause {
  const slots: ReasonSlot[] = [];
  const parts: string[] = [];
  const { stage, sectors, city } = c.startup;
  if (stage === "pre-seed" || stage === "seed") {
    parts.push("Early-stage");
    slots.push({ type: "fallback_stage", value: stage });
  }
  if (sectors[0]) {
    const name = sectorName(sectors[0]);
    parts.push(parts.length ? midSentence(name) : name);
    slots.push({ type: "fallback_sector", value: name });
  }
  parts.push(parts.length ? "startup" : "Startup");
  let text = parts.join(" ");
  if (city) {
    text += ` in ${cityName(city)}`;
    slots.push({ type: "fallback_city", value: cityName(city) });
  }
  if (hiringEngineers) text += ", hiring engineers";
  return { text, slots };
}

export function buildReason(evidence: ScoredEvidence[], c: Candidate): Reason {
  const sharedPoints = evidence.filter(isShared).reduce((sum, e) => sum + e.points, 0);
  const top = pickTop(evidence);
  const strip = ({ type, userFact, personFact, sourceUrl }: ScoredEvidence): TypedEvidence => ({ type, userFact, personFact, sourceUrl });
  if (!top.length || sharedPoints < WEIGHTS.minReasonPoints) {
    const clause = fallbackReason(c, evidence.some((e) => e.type === "hiring"));
    return { ...clause, fallback: true, used: [] };
  }
  const clauses = top.map((e) => TEMPLATES[e.type as SharedType](e));
  // "Builds with TypeScript like you; also studied at IIT Bombay".
  const text = clauses.map((cl, i) => (i === 0 ? cl.text : cl.text[0].toLowerCase() + cl.text.slice(1))).join("; ");
  return { text, slots: clauses.flatMap((cl) => cl.slots), fallback: false, used: top.map(strip) };
}
