// The onboarding questions -> facts. Free-text answers go through the same
// dictionaries as the CV; the preference pickers already hold dictionary ids.
import { z } from "zod";
import { CITIES, REMOTE_ID, SECTORS, STAGE_TERMS } from "./dictionaries/places";
import { findColleges } from "./education";
import { dedupeFacts, normalizeFact, type ParsedFact } from "./normalize";
import { redactContacts } from "./redact";
import { matchEntries } from "./text";

export const QUESTIONS = {
  background: "Where did you grow up and study?",
  outsideWork: "What do you spend real time on outside work or class?",
  lookingFor: "What kind of startup do you want to join?",
} as const;

const shortText = z.string().trim().max(1000).default("");
const ids = (allowed: readonly string[]) =>
  z
    .array(z.string())
    .max(20)
    .default([])
    .transform((list) => list.filter((id) => allowed.includes(id)));

export const answersSchema = z.object({
  background: shortText,
  outsideWork: shortText,
  lookingFor: shortText,
  sectors: ids(SECTORS.map((s) => s.id)),
  stages: ids(STAGE_TERMS.map((s) => s.id)),
  cities: ids(CITIES.map((c) => c.id)),
  remoteOk: z.boolean().default(false),
});
export type Answers = z.infer<typeof answersSchema>;
export type AnswersInput = z.input<typeof answersSchema>;

const STUDY_WORDS = /\b(stud(y|ied|ying)|college|university|institute|graduat\w*|b\.?\s?tech|degree|campus)\b/i;

/** Splits an answer into short clauses: commas, "and", semicolons, full stops, new lines. */
function clauses(text: string): string[] {
  return text
    .split(/[\n;]+|\.(?:\s+|$)|,\s*|\s+and\s+|\s+&\s+/i)
    .map((c) => c.trim())
    .filter(Boolean);
}

/** "I play competitive chess" -> "Play competitive chess". */
function activityLabel(clause: string): string | undefined {
  const label = clause
    .replace(/^(i\s+(also\s+)?(am|'m|have been|love|like|enjoy|spend\s+(my\s+)?(time|weekends|evenings)\s+(on|in)?)?\s*)/i, "")
    .replace(/^(a lot of|lots of|mostly|some)\s+/i, "")
    .trim();
  if (label.length < 3 || label.split(/\s+/).length > 8) return undefined;
  return label[0].toUpperCase() + label.slice(1);
}

export function parseAnswers(input: Answers): ParsedFact[] {
  const facts: ParsedFact[] = [];
  const background = redactContacts(input.background);
  const outsideWork = redactContacts(input.outsideWork);
  const lookingFor = redactContacts(input.lookingFor);

  // Where you grew up and studied: colleges -> education; cities in the
  // clauses that aren't about studying -> hometown.
  for (const college of findColleges(background)) {
    facts.push({ kind: "education", value: college.name, normalized: college.id });
  }
  for (const clause of clauses(background)) {
    if (STUDY_WORDS.test(clause) || findColleges(clause).length) continue;
    for (const city of matchEntries(clause, CITIES)) {
      if (city.id !== REMOTE_ID) facts.push({ kind: "hometown", value: city.name, normalized: city.id });
    }
  }

  // Outside work: each clause is an activity; sector keywords also become interests.
  for (const clause of clauses(outsideWork)) {
    const label = activityLabel(clause);
    if (label) facts.push(normalizeFact("activity", label));
  }

  // What you want: picked ids plus anything named in the free text.
  const sectorIds = new Set([
    ...input.sectors,
    ...matchEntries(`${lookingFor}\n${outsideWork}`, SECTORS).map((s) => s.id),
  ]);
  for (const sector of SECTORS) {
    if (sectorIds.has(sector.id)) facts.push({ kind: "interest", value: sector.name, normalized: sector.id });
  }
  const stageIds = new Set([...input.stages, ...matchEntries(lookingFor, STAGE_TERMS).map((s) => s.id)]);
  for (const stage of STAGE_TERMS) {
    if (stageIds.has(stage.id)) facts.push({ kind: "stage", value: stage.name, normalized: stage.id });
  }
  const cityIds = new Set([...input.cities, ...matchEntries(lookingFor, CITIES).map((c) => c.id)]);
  if (input.remoteOk) cityIds.add(REMOTE_ID);
  for (const city of CITIES) {
    if (cityIds.has(city.id)) facts.push({ kind: "location", value: city.name, normalized: city.id });
  }

  return dedupeFacts(facts);
}
