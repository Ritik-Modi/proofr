import { describe, expect, it } from "vitest";
import {
  MAX_SCORE,
  prepareFacts,
  rankCandidates,
  scoreCandidate,
  scoreCompany,
  scoreEducation,
  scoreLocation,
  scoreRole,
  scoreSector,
  scoreStack,
  scoreStage,
} from "@/lib/match";
import { candidate, fact } from "./fixtures";

const ts = fact("skill", "TypeScript", "typescript");
const next = fact("skill", "Next.js", "nextjs");
const ai = fact("interest", "AI", "ai");
const devtools = fact("interest", "Developer tools", "devtools");

describe("weights", () => {
  it("add up to 100", () => expect(MAX_SCORE).toBe(100));
});

describe("stack overlap", () => {
  it("scores the share of the startup's stack you know, short stacks counted as 4 long", () => {
    const c = candidate({ startup: { techStack: ["typescript", "nextjs", "go", "python"] } });
    expect(scoreStack([ts, next], c).points).toBe(15);
    const short = candidate({ startup: { techStack: ["typescript"] } });
    expect(scoreStack([ts], short).points).toBe(7.5);
  });

  it("gives 0 for an empty stack, never a guess", () => {
    expect(scoreStack([ts, next], candidate({ startup: { techStack: [] } }))).toEqual({ points: 0, evidence: [] });
  });

  it("prefers the source page that published the stack", () => {
    const c = candidate({
      startup: {
        techStack: ["typescript"],
        sources: [
          { url: "https://yc.example/co", note: "YC page" },
          { url: "https://github.com/co", note: "Public repos (stack)" },
        ],
      },
    });
    expect(scoreStack([ts], c).evidence[0]).toMatchObject({ type: "stack", userFact: "TypeScript", personFact: "TypeScript", sourceUrl: "https://github.com/co" });
  });
});

describe("sector overlap", () => {
  it("gives 15 for the first shared sector and 5 per extra, capped at 20", () => {
    expect(scoreSector([ai], candidate({ startup: { sectors: ["ai", "fintech"] } })).points).toBe(15);
    expect(scoreSector([ai, devtools], candidate({ startup: { sectors: ["ai", "devtools"] } })).points).toBe(20);
    expect(scoreSector([ai], candidate({ startup: { sectors: ["fintech"] } })).points).toBe(0);
  });
});

describe("shared education", () => {
  const iitb = fact("education", "IIT Bombay", "iit-bombay");
  const exp = (org: string, orgNormalized: string) => ({ kind: "education" as const, org, orgNormalized, title: "B.Tech", sourceUrl: "https://yc.example/p" });

  it("gives 15 for the same institution with the founder's record as evidence", () => {
    const r = scoreEducation([iitb], candidate({ experiences: [exp("IIT Bombay", "iit-bombay")] }));
    expect(r.points).toBe(15);
    expect(r.evidence[0]).toEqual({ type: "education", userFact: "IIT Bombay", personFact: "IIT Bombay (B.Tech)", sourceUrl: "https://yc.example/p", points: 15 });
  });

  it("gives 5 for a different college in the same city", () => {
    const r = scoreEducation([fact("education", "MNIT Jaipur", "mnit-jaipur")], candidate({ experiences: [exp("LNMIIT", "lnmiit")] }));
    expect(r.points).toBe(5);
    expect(r.evidence[0].type).toBe("education_city");
  });

  it("ignores work experience and unknown colleges", () => {
    const work = { ...exp("IIT Bombay", "iit-bombay"), kind: "work" as const };
    expect(scoreEducation([iitb], candidate({ experiences: [work] })).points).toBe(0);
    expect(scoreEducation([fact("education", "Some College", "some-college")], candidate({ experiences: [exp("Other College", "other-college")] })).points).toBe(0);
  });
});

describe("shared company", () => {
  it("matches normalised employers only from work history", () => {
    const rzp = fact("company", "Razorpay", "razorpay");
    const work = { kind: "work" as const, org: "Razorpay", orgNormalized: "razorpay", title: "PM", sourceUrl: "https://yc.example/p" };
    expect(scoreCompany([rzp], candidate({ experiences: [work] })).points).toBe(10);
    expect(scoreCompany([rzp], candidate({ experiences: [{ ...work, kind: "education" }] })).points).toBe(0);
  });
});

describe("location", () => {
  it("gives 10 for a city you want and 7 for remote", () => {
    expect(scoreLocation([fact("location", "Bengaluru", "bengaluru")], candidate()).points).toBe(10);
    const remote = fact("location", "Remote", "remote");
    expect(scoreLocation([remote], candidate({ startup: { remoteOk: true, city: "delhi" } })).points).toBe(7);
    expect(scoreLocation([remote], candidate({ startup: { remoteOk: false } })).points).toBe(0);
  });
});

describe("stage fit", () => {
  const seed = fact("stage", "Seed", "seed");
  it("gives 0 for an unknown (null) stage even when you picked stages", () => {
    expect(scoreStage([seed], candidate({ startup: { stage: null } })).points).toBe(0);
  });
  it("gives 7 for a matching stage and +3 for an engineering hiring signal", () => {
    const c = candidate({ startup: { stage: "seed", hiringSignal: "Founding Engineer role on its YC page" } });
    expect(scoreStage([seed, ts], c).points).toBe(10);
    expect(scoreStage([seed], c).points).toBe(7); // no skills: not an engineering applicant
    expect(scoreStage([ts], candidate({ startup: { hiringSignal: "Hiring a sales lead" } })).points).toBe(0);
  });
});

describe("role fit", () => {
  it("gives 5 for a technical founder when you have engineering skills", () => {
    expect(scoreRole([ts], candidate({ person: { isTechnical: true, role: "Founder/CTO" } })).points).toBe(5);
    expect(scoreRole([ai], candidate({ person: { isTechnical: true } })).points).toBe(0);
    expect(scoreRole([ts], candidate()).points).toBe(0);
  });
});

describe("confirmed facts only", () => {
  it("drops unconfirmed facts and dedupes across sources", () => {
    const facts = prepareFacts([
      { ...ts, confirmed: true },
      { ...ts, value: "TS", confirmed: true },
      { ...next, confirmed: false },
    ]);
    expect(facts).toEqual([ts]);
  });
});

describe("scoreCandidate", () => {
  it("stays within 0..100 and records per-feature points", () => {
    const r = scoreCandidate([ts, next, ai], candidate({ startup: { techStack: ["typescript", "nextjs"], sectors: ["ai"] } }));
    expect(r.features).toMatchObject({ stack: 15, sector: 15 });
    expect(r.score).toBe(30);
    expect(r.evidence.every((e) => Object.keys(e).sort().join() === "personFact,sourceUrl,type,userFact")).toBe(true);
  });

  it("a person with nothing in common scores 0 and gets the neutral reason", () => {
    const r = scoreCandidate([ts], candidate({ startup: { sectors: ["fintech"], city: "gurugram" } }));
    expect(r.score).toBe(0);
    expect(r.reason).toMatchObject({ fallback: true, text: "Fintech startup in Gurugram" });
  });
});

describe("tie-breaks", () => {
  it("score, then hiring signal, then newer startup, then name", () => {
    const base = { startup: { sectors: ["ai"] } };
    const a = candidate({ ...base, person: { id: "a", fullName: "Zed" }, startup: { sectors: ["ai"], hiringSignal: "Hiring a designer" } });
    const b = candidate({ ...base, person: { id: "b", fullName: "Amy" }, startup: { sectors: ["ai"], foundedYear: 2025 } });
    const c = candidate({ ...base, person: { id: "c", fullName: "Bob" }, startup: { sectors: ["ai"], foundedYear: 2020 } });
    const d = candidate({ ...base, person: { id: "d", fullName: "Abe" }, startup: { sectors: ["ai"], foundedYear: 2020 } });
    const top = candidate({ person: { id: "top", fullName: "Top" }, startup: { sectors: ["ai", "devtools"] } });
    const ranked = rankCandidates([ai, devtools], [d, c, b, a, top]);
    expect(ranked.map((r) => r.personId)).toEqual(["top", "a", "b", "d", "c"]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5]);
  });
});
