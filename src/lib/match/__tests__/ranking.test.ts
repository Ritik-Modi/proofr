// Ranking sanity on real data: the fictional sample CV (Aarav Mehta: MNIT
// Jaipur, ex-Razorpay intern, TypeScript/Next.js, wants dev tools or AI,
// early stage, Bengaluru or remote) against the 71 seeded founders.
import { beforeAll, describe, expect, it } from "vitest";
import { rankCandidates, type Candidate, type MatchResult, type UserFact } from "@/lib/match";
import { sampleFacts, seedCandidates } from "./fixtures";

let user: UserFact[];
let candidates: Candidate[];
let ranked: MatchResult[];
const byId = () => new Map(candidates.map((c) => [c.person.id, c]));

beforeAll(async () => {
  user = await sampleFacts();
  candidates = await seedCandidates();
  ranked = rankCandidates(user, candidates);
});

describe("sample CV ranking", () => {
  it("ranks every founder once with ranks 1..n and scores in 0..100, best first", () => {
    expect(ranked).toHaveLength(candidates.length);
    expect(ranked.map((r) => r.rank)).toEqual(candidates.map((_, i) => i + 1));
    for (let i = 1; i < ranked.length; i++) expect(ranked[i - 1].score).toBeGreaterThanOrEqual(ranked[i].score);
    expect(ranked.every((r) => r.score >= 0 && r.score <= 100)).toBe(true);
  });

  it("puts the founder who also worked at Razorpay first", () => {
    expect(ranked[0].personId).toBe("superkalam/Aseem Gupta");
    expect(ranked[0].reason.text).toMatch(/^Also worked at Razorpay/);
  });

  it("keeps the top 10 in the sectors the user asked for", () => {
    const people = byId();
    for (const r of ranked.slice(0, 10)) {
      expect(people.get(r.personId)!.startup.sectors.some((s) => s === "ai" || s === "devtools"), r.personId).toBe(true);
    }
  });

  it("lets a startup with no published stack still rank on other features", () => {
    const people = byId();
    const noStack = ranked.filter((r) => people.get(r.personId)!.startup.techStack.length === 0);
    expect(noStack.length).toBeGreaterThan(0);
    expect(noStack.every((r) => r.features.stack === 0)).toBe(true);
    expect(Math.min(...noStack.map((r) => r.rank))).toBeLessThanOrEqual(30);
  });

  it("gives null-stage startups 0 stage-match points (hiring signal only)", () => {
    const people = byId();
    for (const r of ranked.filter((r) => people.get(r.personId)!.startup.stage === null)) {
      expect(r.features.stage).toBeLessThanOrEqual(3);
      expect(r.evidence.some((e) => e.type === "stage")).toBe(false);
    }
  });

  it("is deterministic regardless of input order", () => {
    const again = rankCandidates(user, [...candidates].reverse());
    expect(again.map((r) => r.personId)).toEqual(ranked.map((r) => r.personId));
  });

  it("ranks the fintech-only Gurugram startup with nothing shared last, with a neutral reason", () => {
    const last = ranked.at(-1)!;
    expect(last.score).toBe(0);
    expect(last.reason.fallback).toBe(true);
  });
});
