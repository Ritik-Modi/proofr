// Feature scorers (PLAN.md section 7). Each takes the user's confirmed facts
// and one candidate and returns points plus the evidence pairs behind them.
// Missing data on either side gives 0 points for that feature: a startup with
// no published stack or an unknown stage is "no signal", never a guess.
import { REMOTE_ID } from "@/lib/cv";
import { cityName, collegeCity, sectorName, skillName, stageName } from "./labels";
import type { Candidate, FeatureResult, ScoredEvidence, UserFact } from "./types";
import { WEIGHTS } from "./weights";

const round1 = (n: number) => Math.round(n * 10) / 10;

const NONE: FeatureResult = { points: 0, evidence: [] };

function factsOf(facts: UserFact[], kind: UserFact["kind"]): UserFact[] {
  return facts.filter((f) => f.kind === kind);
}

/** The page that best supports a startup-level fact. */
function startupSource(c: Candidate, prefer?: RegExp): string | null {
  const preferred = prefer ? c.startup.sources.find((s) => prefer.test(s.note ?? "")) : undefined;
  return (preferred ?? c.startup.sources[0])?.url ?? null;
}

/** "IIT Bombay (B.Tech)" style label for a founder's stored experience. */
function experienceLabel(e: Candidate["experiences"][number]): string {
  return e.title ? `${e.org} (${e.title})` : e.org;
}

/** An engineering applicant is anyone with at least one confirmed skill. */
const isEngineer = (facts: UserFact[]) => factsOf(facts, "skill").length > 0;

export function scoreStack(facts: UserFact[], c: Candidate): FeatureResult {
  const stack = c.startup.techStack;
  if (!stack.length) return NONE;
  const source = startupSource(c, /stack|repos|languages/i);
  const mine = new Map(factsOf(facts, "skill").map((f) => [f.normalized, f]));
  // In the order you listed your skills, so the reason names what you lead with.
  const shared = [...mine.keys()].filter((id) => stack.includes(id));
  if (!shared.length) return NONE;
  const { max, minStackSize } = WEIGHTS.stack;
  const points = round1((max * shared.length) / Math.max(stack.length, minStackSize));
  const each = round1(points / shared.length);
  return {
    points,
    evidence: shared.map((id) => ({
      type: "stack",
      userFact: mine.get(id)!.value,
      personFact: skillName(id),
      sourceUrl: source,
      points: each,
    })),
  };
}

export function scoreSector(facts: UserFact[], c: Candidate): FeatureResult {
  const mine = new Map(factsOf(facts, "interest").map((f) => [f.normalized, f]));
  const shared = c.startup.sectors.filter((id) => mine.has(id));
  if (!shared.length) return NONE;
  const { first, eachExtra, max } = WEIGHTS.sector;
  const source = startupSource(c);
  const evidence = shared.map<ScoredEvidence>((id, i) => ({
    type: "sector",
    userFact: mine.get(id)!.value,
    personFact: sectorName(id),
    sourceUrl: source,
    points: i === 0 ? first : eachExtra,
  }));
  return { points: Math.min(max, first + eachExtra * (shared.length - 1)), evidence };
}

export function scoreEducation(facts: UserFact[], c: Candidate): FeatureResult {
  const mine = factsOf(facts, "education");
  const theirs = c.experiences.filter((e) => e.kind === "education");
  if (!mine.length || !theirs.length) return NONE;
  const { sameInstitution, sameCity, max } = WEIGHTS.education;

  const same: ScoredEvidence[] = [];
  for (const e of theirs) {
    const fact = mine.find((f) => f.normalized === e.orgNormalized);
    if (fact && !same.some((s) => s.userFact === fact.value)) {
      same.push({ type: "education", userFact: fact.value, personFact: experienceLabel(e), sourceUrl: e.sourceUrl, points: 0 });
    }
  }
  if (same.length) {
    same[0].points = sameInstitution;
    return { points: Math.min(max, sameInstitution), evidence: same };
  }

  // Different colleges in the same city (both colleges must be in the dictionary).
  for (const e of theirs) {
    const theirCity = collegeCity(e.orgNormalized);
    const fact = theirCity ? mine.find((f) => collegeCity(f.normalized) === theirCity) : undefined;
    if (fact && theirCity) {
      return {
        points: sameCity,
        evidence: [
          {
            type: "education_city",
            userFact: `${fact.value}, ${cityName(theirCity)}`,
            personFact: `${experienceLabel(e)}, ${cityName(theirCity)}`,
            sourceUrl: e.sourceUrl,
            points: sameCity,
          },
        ],
      };
    }
  }
  return NONE;
}

export function scoreCompany(facts: UserFact[], c: Candidate): FeatureResult {
  const mine = factsOf(facts, "company");
  if (!mine.length) return NONE;
  const evidence: ScoredEvidence[] = [];
  for (const e of c.experiences) {
    if (e.kind !== "work") continue;
    const fact = mine.find((f) => f.normalized === e.orgNormalized);
    if (fact && !evidence.some((x) => x.userFact === fact.value)) {
      evidence.push({
        type: "company",
        userFact: fact.value,
        personFact: experienceLabel(e),
        sourceUrl: e.sourceUrl,
        points: evidence.length ? 0 : WEIGHTS.company.first,
      });
    }
  }
  return evidence.length ? { points: Math.min(WEIGHTS.company.max, WEIGHTS.company.first), evidence } : NONE;
}

export function scoreLocation(facts: UserFact[], c: Candidate): FeatureResult {
  const mine = factsOf(facts, "location");
  const source = startupSource(c);
  const city = c.startup.city ? mine.find((f) => f.normalized === c.startup.city) : undefined;
  if (city && c.startup.city) {
    return {
      points: WEIGHTS.location.sameCity,
      evidence: [{ type: "location", userFact: city.value, personFact: cityName(c.startup.city), sourceUrl: source, points: WEIGHTS.location.sameCity }],
    };
  }
  const remote = mine.find((f) => f.normalized === REMOTE_ID);
  if (remote && c.startup.remoteOk) {
    return {
      points: WEIGHTS.location.remote,
      evidence: [{ type: "location", userFact: remote.value, personFact: cityName(REMOTE_ID), sourceUrl: source, points: WEIGHTS.location.remote }],
    };
  }
  return NONE;
}

/** Hiring signals that mention engineering roles. */
const ENGINEERING_ROLE = /engineer|developer|technical staff|\bsde\b|full[\s-]?stack|backend|frontend/i;

export function scoreStage(facts: UserFact[], c: Candidate): FeatureResult {
  const evidence: ScoredEvidence[] = [];
  const source = startupSource(c);
  const wanted = c.startup.stage ? factsOf(facts, "stage").find((f) => f.normalized === c.startup.stage) : undefined;
  if (wanted && c.startup.stage) {
    evidence.push({ type: "stage", userFact: wanted.value, personFact: stageName(c.startup.stage), sourceUrl: source, points: WEIGHTS.stage.match });
  }
  const signal = c.startup.hiringSignal;
  if (signal && ENGINEERING_ROLE.test(signal) && isEngineer(facts)) {
    evidence.push({
      type: "hiring",
      userFact: "Engineering skills on your profile",
      personFact: signal,
      sourceUrl: startupSource(c, /hiring|jobs|roles/i),
      points: WEIGHTS.stage.hiringEngineers,
    });
  }
  const points = evidence.reduce((sum, e) => sum + e.points, 0);
  return points ? { points: Math.min(WEIGHTS.stage.max, points), evidence } : NONE;
}

export function scoreRole(facts: UserFact[], c: Candidate): FeatureResult {
  if (!c.person.isTechnical || !isEngineer(facts)) return NONE;
  return {
    points: WEIGHTS.role.technicalFounder,
    evidence: [
      {
        type: "role",
        userFact: "Engineering skills on your profile",
        personFact: c.person.role ?? "Technical founder",
        sourceUrl: startupSource(c),
        points: WEIGHTS.role.technicalFounder,
      },
    ],
  };
}

export const SCORERS = {
  stack: scoreStack,
  sector: scoreSector,
  education: scoreEducation,
  company: scoreCompany,
  location: scoreLocation,
  stage: scoreStage,
  role: scoreRole,
} as const;
