// The email template (PLAN.md section 7, "Email personalisation"). Every
// slot is filled from one of three places and nothing else:
//   - your confirmed facts (who you are),
//   - match evidence of a shared type (what you have in common), starting
//     with `reason_evidence[0]`, the item the /people reason leads with,
//   - the startup's own record (why this startup: one-liner, hiring signal).
// Signal evidence (`hiring`, `role`) is never phrased as something you share,
// and its userFact ("Engineering skills on your profile") is never quoted.
// With no shared evidence there is no commonality sentence, so no "we both".
// Each slot used is recorded in `factsUsed` for the "Facts used" checklist.
import { normalizeCompany } from "@/lib/cv";
import { SHARED_TYPES, cityName, sectorName, type SharedType } from "@/lib/match";
import type { Draft, DraftFact, DraftInput, Evidence } from "./types";

/** The body stays under this many words (PLAN.md: under 120). */
export const MAX_TEMPLATE_WORDS = 119;

const isShared = (e: Evidence): e is Evidence & { type: SharedType } => (SHARED_TYPES as readonly string[]).includes(e.type);

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** "a", "a and b", "a, b and c". */
export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** Drops legal suffixes for display: "Pixelcraft Labs Pvt Ltd" -> "Pixelcraft Labs". */
export function displayOrg(name: string): string {
  let n = name.trim();
  const suffix = /[\s,]+(pvt\.?|private|ltd\.?|limited|llp|inc\.?|llc|corp\.?|corporation|gmbh)\.?$/i;
  for (let i = 0; i < 3; i++) n = n.replace(suffix, "").trim();
  return n || name.trim();
}

/**
 * The startup's one-liner as a short quotable phrase: first segment of
 * "A | B | C" lists, no emoji, no trailing punctuation or ellipsis.
 */
export function cleanOneLiner(oneLiner: string | null): string | null {
  if (!oneLiner) return null;
  const text = oneLiner
    .split(" | ")[0]
    .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F]/gu, "")
    .replace(/[\s.…!]+$/u, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length >= 3 && text.length <= 90 ? text : null;
}

/** Tools everyone lists; the intro names a real language or framework instead. */
const LOW_SIGNAL_SKILLS = new Set(["git", "ci-cd", "rest-api", "sql", "html", "css", "linux", "vercel", "figma"]);

/** Lower-cases a display name mid-sentence unless it starts with an acronym ("AI", "B2B"). */
const midSentence = (name: string) => (/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name);

const firstNameOf = (p: DraftInput["person"]) => p.firstName?.trim() || p.fullName.trim().split(/\s+/)[0];

/** How much optional detail to include; the writer shrinks this until the body fits. */
type Detail = { stackItems: number; secondary: boolean; companies: number; skills: number; hiring: boolean };
const DETAIL_STEPS: Detail[] = [
  { stackItems: 3, secondary: true, companies: 2, skills: 2, hiring: true },
  { stackItems: 2, secondary: true, companies: 1, skills: 2, hiring: true },
  { stackItems: 2, secondary: true, companies: 1, skills: 0, hiring: false },
  { stackItems: 1, secondary: false, companies: 1, skills: 0, hiring: false },
];

/** One sentence plus the facts it rests on. */
type Sentence = { text: string; facts: DraftFact[] };

const shared = (e: Evidence, value: string): DraftFact => ({
  part: "commonality",
  from: "shared",
  kind: e.type,
  value,
  personFact: e.personFact,
  sourceUrl: e.sourceUrl,
});

/** The commonality sentence for one evidence item (stack items are grouped). */
function commonalitySentence(e: Evidence & { type: SharedType }, stack: Evidence[], startupName: string): Sentence {
  switch (e.type) {
    case "education":
      return { text: `We both studied at ${e.userFact}.`, facts: [shared(e, e.userFact)] };
    case "company": {
      const org = displayOrg(e.userFact);
      return { text: `We both worked at ${org}.`, facts: [shared(e, org)] };
    }
    case "education_city": {
      const city = e.personFact.split(", ").at(-1)!;
      return { text: `We both studied in ${city}.`, facts: [shared(e, city)] };
    }
    case "stack": {
      const names = stack.map((s) => s.personFact);
      return {
        text: `You build ${startupName} with ${joinList(names)}, the same tools I work with.`,
        facts: stack.map((s) => shared(s, s.personFact)),
      };
    }
    case "sector": {
      const sector = midSentence(e.personFact);
      return { text: `You're building in ${sector}, a space I want to work in.`, facts: [shared(e, sector)] };
    }
    case "stage": {
      const stage = e.personFact.startsWith("Series") ? e.personFact : e.personFact.toLowerCase();
      return { text: `${startupName} is at the ${stage} stage, the kind of team I'm looking for.`, facts: [shared(e, stage)] };
    }
    case "location":
      return e.personFact === cityName("remote")
        ? { text: "You hire remotely, and I'm open to remote work.", facts: [shared(e, "remote work")] }
        : { text: `You're based in ${e.personFact}, where I want to work.`, facts: [shared(e, e.personFact)] };
  }
}

/** Primary item = reason_evidence[0]; secondary = the next shared item of a different type. */
export function pickCommonality(input: DraftInput): Evidence[] {
  const ordered = [...input.reasonEvidence, ...input.evidence].filter(isShared);
  const primary = ordered[0];
  // No shared item behind the /people reason means nothing to claim.
  if (!primary || !input.reasonEvidence.some(isShared)) return [];
  const secondary = ordered.find((e) => e.type !== primary.type);
  return secondary ? [primary, secondary] : [primary];
}

function subjectLine(top: Evidence | undefined, startupName: string): { text: string; facts: DraftFact[] } {
  const join = `interested in joining ${startupName}`;
  const s = (kind: string, value: string, e: Evidence): DraftFact => ({
    part: "subject",
    from: "shared",
    kind,
    value,
    personFact: e.personFact,
    sourceUrl: e.sourceUrl,
  });
  if (top?.type === "education") return { text: `Also studied at ${top.userFact}, ${join}`, facts: [s("education", top.userFact, top)] };
  if (top?.type === "company") {
    const org = displayOrg(top.userFact);
    return { text: `Also worked at ${org}, ${join}`, facts: [s("company", org, top)] };
  }
  if (top?.type === "education_city") {
    const city = top.personFact.split(", ").at(-1)!;
    return { text: `Also studied in ${city}, ${join}`, facts: [s("education_city", city, top)] };
  }
  if (top?.type === "stack") return { text: `${top.personFact} developer ${join}`, facts: [s("stack", top.personFact, top)] };
  return { text: `Interested in joining ${startupName}`, facts: [] };
}

function build(input: DraftInput, d: Detail): Draft {
  const { startup, sender } = input;
  const facts: DraftFact[] = [];
  const you = (part: DraftFact["part"], kind: string, value: string): DraftFact => ({ part, from: "you", kind, value, sourceUrl: null });
  const fromStartup = (kind: string, value: string): DraftFact => ({
    part: "why",
    from: "startup",
    kind,
    value,
    sourceUrl: startup.sources[0]?.url ?? null,
  });

  // What you have in common (decided first, so the intro doesn't repeat it).
  const picked = pickCommonality(input).slice(0, d.secondary ? 2 : 1);
  const stackEvidence = input.evidence.filter((e) => e.type === "stack").slice(0, d.stackItems);
  const common = picked.map((e) => commonalitySentence(e as Evidence & { type: SharedType }, stackEvidence, startup.name));
  const claimed = (type: string) => picked.some((e) => e.type === type);

  // Who you are, from confirmed facts only.
  const name = sender.fullName?.trim() || null;
  const education = claimed("education") ? undefined : input.facts.find((f) => f.kind === "education");
  const sharedCompany = picked.find((e) => e.type === "company");
  const companies = input.facts
    .filter((f) => f.kind === "company" && (!sharedCompany || normalizeCompany(f.value) !== normalizeCompany(sharedCompany.userFact)))
    .slice(0, d.companies)
    .map((f) => displayOrg(f.value));
  // Prefer skills they also use; none when the stack sentence already names them.
  const stackSkills = new Set(stackEvidence.map((e) => e.userFact));
  const mySkills = input.facts.filter((f) => f.kind === "skill" && !LOW_SIGNAL_SKILLS.has(f.normalized));
  const skills = claimed("stack")
    ? []
    : [...mySkills.filter((f) => stackSkills.has(f.value)), ...mySkills.filter((f) => !stackSkills.has(f.value))].slice(0, d.skills).map((f) => f.value);

  const intro: string[] = [];
  if (name) {
    intro.push(education ? `I'm ${name}, and I studied at ${education.value}.` : `I'm ${name}.`);
    facts.push(you("intro", "name", name));
  } else if (education) {
    intro.push(`I studied at ${education.value}.`);
  }
  if (education) facts.push(you("intro", "education", education.value));
  if (companies.length) {
    intro.push(`I've worked at ${joinList(companies)}${skills.length ? ` and build with ${joinList(skills)}` : ""}.`);
  } else if (skills.length) {
    intro.push(`I build with ${joinList(skills)}.`);
  }
  for (const c of companies) facts.push(you("intro", "company", c));
  for (const s of skills) facts.push(you("intro", "skill", s));

  for (const c of common) facts.push(...c.facts);

  // Why this startup, from its own record.
  const tagline = cleanOneLiner(startup.oneLiner);
  const sector = startup.sectors[0] && !claimed("sector") ? sectorName(startup.sectors[0]) : null;
  let why: string;
  if (tagline) {
    why = `I'd like to help build ${startup.name} ("${tagline}")`;
    facts.push(fromStartup("one_liner", tagline));
  } else if (sector) {
    why = `I'd like to help build ${startup.name}'s ${midSentence(sector)} product`;
    facts.push(fromStartup("sector", midSentence(sector)));
  } else {
    why = `I'd like to help build ${startup.name}`;
  }
  if (d.hiring && startup.hiringSignal) {
    why += ", and I saw you're hiring";
    facts.push(fromStartup("hiring", startup.hiringSignal));
  }
  why += ".";

  const ask = "Would you be open to a 15-minute call about joining the team? Happy to share what I've built.";
  const signoff = name ? `Best,\n${name.split(/\s+/)[0]}` : "Best,";
  if (name) facts.push(you("signoff", "name", name.split(/\s+/)[0]));

  const paragraphs = [
    `Hi ${firstNameOf(input.person)},`,
    intro.join(" "),
    [...common.map((c) => c.text), why].join(" "),
    ask,
    signoff,
  ].filter(Boolean);

  const subject = subjectLine(picked[0], startup.name);
  return {
    subject: subject.text,
    body: paragraphs.join("\n\n"),
    factsUsed: [...subject.facts, ...facts],
    sharedClaim: picked.length > 0,
  };
}

/**
 * Writes the template draft. Optional detail (extra stack items, the second
 * commonality, a second company, skills, the hiring note) is dropped step by
 * step until the body is under 120 words.
 */
export function writeTemplateDraft(input: DraftInput): Draft {
  let draft = build(input, DETAIL_STEPS[0]);
  for (const step of DETAIL_STEPS.slice(1)) {
    if (wordCount(draft.body) <= MAX_TEMPLATE_WORDS) break;
    draft = build(input, step);
  }
  return draft;
}
