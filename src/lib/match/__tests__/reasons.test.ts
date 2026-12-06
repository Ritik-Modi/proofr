// Truthfulness: every value a reason names must be in the user's confirmed
// facts AND in the person's stored record (PLAN.md section 7). Runs over the
// whole seed dataset with the sample CV, plus synthetic profiles that hit
// every template.
import { describe, expect, it } from "vitest";
import { REMOTE_ID, normalizeCompany, normalizeFact } from "@/lib/cv";
import {
  TEMPLATES,
  cityName,
  collegeCity,
  prepareFacts,
  rankCandidates,
  scoreCandidate,
  sectorName,
  type Candidate,
  type MatchResult,
  type ReasonSlot,
  type SharedType,
  type UserFact,
} from "@/lib/match";
import { candidate, fact, sampleFacts, seedCandidates } from "./fixtures";

const ids = (facts: UserFact[], kind: UserFact["kind"]) => new Set(facts.filter((f) => f.kind === kind).map((f) => f.normalized));

/** Is this slot value present on both sides? Each check reads the raw records, not the evidence. */
function slotIsTrue(slot: ReasonSlot, user: UserFact[], c: Candidate): boolean {
  const edu = c.experiences.filter((e) => e.kind === "education").map((e) => e.orgNormalized);
  const work = c.experiences.filter((e) => e.kind === "work").map((e) => e.orgNormalized);
  switch (slot.type) {
    case "stack": {
      const id = normalizeFact("skill", slot.value).normalized;
      return ids(user, "skill").has(id) && c.startup.techStack.includes(id);
    }
    case "sector": {
      const id = normalizeFact("interest", slot.value).normalized;
      return ids(user, "interest").has(id) && c.startup.sectors.includes(id);
    }
    case "education": {
      const id = normalizeFact("education", slot.value).normalized;
      return ids(user, "education").has(id) && edu.includes(id);
    }
    case "education_city": {
      const inCity = (id: string) => {
        const city = collegeCity(id);
        return city !== undefined && cityName(city) === slot.value;
      };
      return [...ids(user, "education")].some(inCity) && edu.some(inCity);
    }
    case "company": {
      const id = normalizeCompany(slot.value);
      return ids(user, "company").has(id) && work.includes(id);
    }
    case "location": {
      const id = normalizeFact("location", slot.value).normalized;
      if (id === REMOTE_ID) return ids(user, "location").has(REMOTE_ID) && c.startup.remoteOk;
      return ids(user, "location").has(id) && c.startup.city === id;
    }
    case "stage": {
      const id = normalizeFact("stage", slot.value).normalized;
      return ids(user, "stage").has(id) && c.startup.stage === id;
    }
    default:
      return false;
  }
}

/** Neutral reasons may only describe the startup from its own record. */
function fallbackSlotIsTrue(slot: ReasonSlot, c: Candidate): boolean {
  switch (slot.type) {
    case "fallback_stage":
      return c.startup.stage === slot.value && ["pre-seed", "seed"].includes(slot.value);
    case "fallback_sector":
      return c.startup.sectors.map(sectorName).includes(slot.value);
    case "fallback_city":
      return c.startup.city !== null && cityName(c.startup.city) === slot.value;
    default:
      return false;
  }
}

function assertTruthful(results: MatchResult[], user: UserFact[], candidates: Candidate[]) {
  const byId = new Map(candidates.map((c) => [c.person.id, c]));
  for (const r of results) {
    const c = byId.get(r.personId)!;
    const where = `${r.personId}: "${r.reason.text}"`;
    expect(r.reason.slots.length, where).toBeGreaterThan(0);
    for (const slot of r.reason.slots) {
      // Case-insensitive: the second clause starts lower-case ("...; pre-seed stage").
      const shown = slot.type === "fallback_stage" ? "Early-stage" : slot.value;
      expect(r.reason.text.toLowerCase(), where).toContain(shown.toLowerCase());
      expect(r.reason.fallback ? fallbackSlotIsTrue(slot, c) : slotIsTrue(slot, user, c), `${where} slot ${JSON.stringify(slot)}`).toBe(true);
    }
    if (r.reason.fallback) {
      expect(r.reason.text, where).not.toMatch(/\byou/i);
      expect(r.reason.used).toEqual([]);
    } else {
      // The text is exactly the templates applied to at most two evidence items, nothing else.
      expect(r.reason.used.length).toBeGreaterThan(0);
      expect(r.reason.used.length).toBeLessThanOrEqual(2);
      const rendered = r.reason.used
        .map((e, i) => {
          const t = TEMPLATES[e.type as SharedType](e).text;
          return i === 0 ? t : t[0].toLowerCase() + t.slice(1);
        })
        .join("; ");
      expect(r.reason.text, where).toBe(rendered);
      for (const e of r.reason.used) expect(r.evidence, where).toContainEqual(e);
    }
  }
}

describe("reason truthfulness on the seed dataset", () => {
  it("holds for the sample CV profile", async () => {
    const user = await sampleFacts();
    const candidates = await seedCandidates();
    assertTruthful(rankCandidates(user, candidates), user, candidates);
  });

  it("holds for profiles that hit every template", async () => {
    const candidates = await seedCandidates();
    const profiles: UserFact[][] = [
      // IIT Bombay grad (12 founders), ex-Google, wants Series A in Bengaluru.
      [
        fact("education", "IIT Bombay", "iit-bombay"),
        fact("company", "Google", "google"),
        fact("skill", "Python", "python"),
        fact("interest", "Fintech", "fintech"),
        fact("stage", "Series A", "series-a"),
        fact("location", "Bengaluru", "bengaluru"),
      ],
      // Studied in Mumbai elsewhere (same-city fallback), remote only.
      [fact("education", "VJTI Mumbai", "vjti"), fact("location", "Remote", "remote"), fact("skill", "Go", "go")],
      // Nothing but a skill nobody uses.
      [fact("skill", "COBOL", "cobol")],
      // No facts at all.
      [],
    ];
    for (const user of profiles) assertTruthful(rankCandidates(user, candidates), user, candidates);
  });

  it("covers every template type somewhere", async () => {
    const candidates = await seedCandidates();
    const users = [
      await sampleFacts(),
      [fact("education", "IIT Bombay", "iit-bombay"), fact("stage", "Series A", "series-a"), fact("company", "Google", "google")],
      [fact("location", "Remote", "remote")],
      [fact("location", "Delhi", "delhi"), fact("interest", "Fintech", "fintech")],
    ];
    const seen = new Set(users.flatMap((u) => rankCandidates(u, candidates).flatMap((r) => r.reason.slots.map((s) => s.type))));
    for (const t of ["stack", "sector", "education", "company", "location", "stage", "fallback_sector", "fallback_city"]) {
      expect(seen, t).toContain(t);
    }
  });
});

describe("reason building", () => {
  const ts = fact("skill", "TypeScript", "typescript");

  it("uses the top two items, two different types first", () => {
    const c = candidate({ startup: { techStack: ["typescript", "nextjs"], sectors: ["ai"], city: "bengaluru" } });
    const user = [ts, fact("skill", "Next.js", "nextjs"), fact("interest", "AI", "ai")];
    expect(scoreCandidate(user, c).reason.text).toBe("Builds with TypeScript like you; works on AI, which you listed as an interest");
  });

  it("puts a shared college or employer ahead of stack and sector", () => {
    const c = candidate({
      startup: { techStack: ["typescript"], sectors: ["ai"] },
      experiences: [{ kind: "education", org: "IIT Bombay", orgNormalized: "iit-bombay", title: "B.Tech", sourceUrl: "https://yc.example/p" }],
    });
    const user = [ts, fact("interest", "AI", "ai"), fact("education", "IIT Bombay", "iit-bombay")];
    expect(scoreCandidate(user, c).reason.text).toBe("Also studied at IIT Bombay; builds with TypeScript like you");
  });

  it("falls back to a neutral line when shared evidence is weak", () => {
    const c = candidate({ startup: { techStack: ["typescript", "go", "rust", "java", "kotlin"], sectors: ["devtools"], stage: "seed", hiringSignal: "Backend Engineer role" } });
    const r = scoreCandidate([ts], c); // 30 x 1/5 = 6 shared points, under the 8-point bar
    expect(r.features.stack).toBe(6);
    expect(r.reason).toMatchObject({ fallback: true, text: "Early-stage developer tools startup in Bengaluru, hiring engineers" });
  });

  it("never claims something from an unconfirmed fact", async () => {
    const candidates = await seedCandidates();
    const facts = prepareFacts([
      { ...fact("education", "IIT Bombay", "iit-bombay"), confirmed: false },
      { ...fact("interest", "AI", "ai"), confirmed: true },
    ]);
    for (const r of rankCandidates(facts, candidates)) expect(r.reason.text).not.toContain("IIT Bombay");
  });
});
