// The template only says what the records support: who you are from your
// confirmed facts, what you share from shared-type evidence, and why this
// startup from its own record. Run over every founder for the sample CV and
// over hand-made edge cases.
import { beforeAll, describe, expect, it } from "vitest";
import { cleanOneLiner, displayOrg, joinList, MAX_TEMPLATE_WORDS, wordCount, writeTemplateDraft, type DraftInput } from "@/lib/draft";
import { SHARED_TYPES, prepareFacts, rankCandidates, type Evidence, type UserFact } from "@/lib/match";
import { fact, sampleFacts, seedCandidates } from "@/lib/match/__tests__/fixtures";
import { readSeedFile } from "@/lib/seed";

const SIGNAL_USER_FACT = "Engineering skills on your profile";

function input(over: Partial<DraftInput> = {}): DraftInput {
  return {
    sender: { fullName: "Riya Sharma" },
    facts: [fact("education", "IIT Bombay", "iit-bombay"), fact("company", "Razorpay", "razorpay"), fact("skill", "TypeScript", "typescript"), fact("skill", "Go", "go")],
    person: { fullName: "Ananya Rao", firstName: "Ananya" },
    startup: {
      name: "Example Co",
      oneLiner: "Testing tools for API teams",
      sectors: ["devtools"],
      stage: "seed",
      hiringSignal: "Founding Engineer role on its YC page",
      sources: [{ url: "https://example.com/about" }],
    },
    reasonEvidence: [],
    evidence: [],
    ...over,
  };
}

const ev = (type: string, userFact: string, personFact: string): Evidence => ({ type, userFact, personFact, sourceUrl: "https://example.com/src" });

describe("sample CV drafts for all 71 founders", () => {
  type Case = { id: string; draft: ReturnType<typeof writeTemplateDraft>; input: DraftInput };
  let cases: Case[];
  let facts: UserFact[];

  beforeAll(async () => {
    facts = prepareFacts((await sampleFacts()).map((f) => ({ ...f, confirmed: true })));
    const candidates = await seedCandidates();
    const seed = await readSeedFile();
    cases = rankCandidates(facts, candidates).map((m) => {
      const c = candidates.find((x) => x.person.id === m.personId)!;
      const s = seed.find((x) => x.name === c.startup.name)!;
      const i: DraftInput = {
        sender: { fullName: "Aarav Mehta" },
        facts,
        person: { fullName: c.person.fullName, firstName: null },
        startup: { name: s.name, oneLiner: s.one_liner ?? null, sectors: c.startup.sectors, stage: c.startup.stage, hiringSignal: c.startup.hiringSignal, sources: c.startup.sources },
        reasonEvidence: m.reason.used,
        evidence: m.evidence,
      };
      return { id: m.personId, draft: writeTemplateDraft(i), input: i };
    });
  });

  it("keeps every body under 120 words", () => {
    expect(cases).toHaveLength(71);
    for (const { id, draft } of cases) expect(wordCount(draft.body), id).toBeLessThanOrEqual(MAX_TEMPLATE_WORDS);
  });

  it("puts every fact used into the email text", () => {
    for (const { id, draft } of cases) {
      const text = `${draft.subject}\n${draft.body}`;
      for (const f of draft.factsUsed.filter((f) => f.kind !== "hiring")) expect(text, `${id}: ${f.value}`).toContain(f.value);
    }
  });

  it("takes 'you' facts only from confirmed facts (or the CV name)", () => {
    const values = new Set([...facts.map((f) => f.value), ...facts.map((f) => displayOrg(f.value))]);
    for (const { draft } of cases) {
      for (const f of draft.factsUsed.filter((f) => f.from === "you")) {
        if (f.kind === "name") expect(["Aarav Mehta", "Aarav"]).toContain(f.value);
        else expect(values.has(f.value), f.value).toBe(true);
      }
    }
  });

  it("takes shared facts only from shared-type evidence of that founder", () => {
    for (const { id, draft, input: i } of cases) {
      for (const f of draft.factsUsed.filter((f) => f.from === "shared")) {
        expect((SHARED_TYPES as readonly string[]).includes(f.kind), id).toBe(true);
        expect(
          i.evidence.some((e) => e.type === f.kind && e.personFact === f.personFact),
          `${id}: ${f.kind} ${f.value}`,
        ).toBe(true);
      }
    }
  });

  it("takes startup facts only from the startup's record", () => {
    for (const { draft, input: i } of cases) {
      for (const f of draft.factsUsed.filter((f) => f.from === "startup")) {
        const allowed = [cleanOneLiner(i.startup.oneLiner), i.startup.hiringSignal];
        if (f.kind === "sector") expect(i.startup.sectors.length).toBeGreaterThan(0);
        else expect(allowed).toContain(f.value);
      }
    }
  });

  it("never quotes a signal's placeholder userFact, and claims 'we both' only with shared evidence", () => {
    for (const { id, draft, input: i } of cases) {
      expect(draft.body).not.toContain(SIGNAL_USER_FACT);
      if (/we both/i.test(draft.body)) {
        expect(i.reasonEvidence.length, id).toBeGreaterThan(0);
        expect(draft.sharedClaim).toBe(true);
      }
    }
  });

  it("leads the top match with the Razorpay commonality", () => {
    const top = cases[0];
    expect(top.id).toBe("superkalam/Aseem Gupta");
    expect(top.draft.subject).toBe("Also worked at Razorpay, interested in joining SuperKalam");
    expect(top.draft.body).toContain("We both worked at Razorpay.");
    // The shared company isn't repeated in the intro.
    expect(top.draft.body.match(/Razorpay/g)).toHaveLength(1);
  });

  it("writes no shared claim for the founders with the neutral reason", () => {
    const neutral = cases.filter((c) => c.input.reasonEvidence.length === 0);
    expect(neutral.length).toBeGreaterThan(0);
    for (const { draft } of neutral) {
      expect(draft.sharedClaim).toBe(false);
      expect(draft.body).not.toMatch(/we both|You build|You're building|You hire|You're based/);
      expect(draft.subject).toMatch(/^Interested in joining /);
    }
  });
});

describe("template edge cases", () => {
  it("has no commonality line without shared evidence, even if signals exist", () => {
    const d = writeTemplateDraft(input({ evidence: [ev("hiring", SIGNAL_USER_FACT, "Founding Engineer role"), ev("role", SIGNAL_USER_FACT, "CTO")] }));
    expect(d.sharedClaim).toBe(false);
    expect(d.body).not.toMatch(/we both/i);
    expect(d.body).not.toContain(SIGNAL_USER_FACT);
    expect(d.factsUsed.every((f) => f.from !== "shared")).toBe(true);
  });

  it("claims nothing when reason_evidence is empty, even if weak shared evidence exists", () => {
    const d = writeTemplateDraft(input({ evidence: [ev("location", "Bengaluru", "Bengaluru")] }));
    expect(d.sharedClaim).toBe(false);
    expect(d.body).not.toContain("where I want to work");
  });

  it("says 'we both studied at' for a shared college and doesn't repeat it in the intro", () => {
    const e = ev("education", "IIT Bombay", "IIT Bombay (B.Tech)");
    const d = writeTemplateDraft(input({ reasonEvidence: [e], evidence: [e] }));
    expect(d.subject).toBe("Also studied at IIT Bombay, interested in joining Example Co");
    expect(d.body).toContain("We both studied at IIT Bombay.");
    expect(d.body).not.toContain("and I studied at");
    expect(d.factsUsed).toContainEqual(expect.objectContaining({ from: "shared", kind: "education", value: "IIT Bombay", personFact: "IIT Bombay (B.Tech)" }));
  });

  it("groups stack evidence into one sentence and uses a different type second", () => {
    const stack = [ev("stack", "TypeScript", "TypeScript"), ev("stack", "Go", "Go")];
    const sector = ev("sector", "Developer tools", "Developer tools");
    const d = writeTemplateDraft(input({ reasonEvidence: [stack[0], sector], evidence: [...stack, sector] }));
    expect(d.body).toContain("You build Example Co with TypeScript and Go, the same tools I work with.");
    expect(d.body).toContain("You're building in developer tools, a space I want to work in.");
    expect(d.subject).toBe("TypeScript developer interested in joining Example Co");
    // Skills are not repeated in the intro once the stack sentence names them.
    expect(d.body).not.toContain("build with");
  });

  it("phrases remote and city location evidence differently", () => {
    const remote = ev("location", "Remote", "Remote");
    expect(writeTemplateDraft(input({ reasonEvidence: [remote], evidence: [remote] })).body).toContain("You hire remotely, and I'm open to remote work.");
    const city = ev("location", "Bengaluru", "Bengaluru");
    expect(writeTemplateDraft(input({ reasonEvidence: [city], evidence: [city] })).body).toContain("You're based in Bengaluru, where I want to work.");
  });

  it("works without a name: no 'I'm', plain sign-off", () => {
    const d = writeTemplateDraft(input({ sender: { fullName: null } }));
    expect(d.body).not.toContain("I'm");
    expect(d.body).toContain("I studied at IIT Bombay.");
    expect(d.body.endsWith("Best,")).toBe(true);
  });

  it("falls back to the sector, then the name, when there is no usable one-liner", () => {
    expect(writeTemplateDraft(input({ startup: { ...input().startup, oneLiner: null } })).body).toContain("I'd like to help build Example Co's developer tools product, and I saw you're hiring.");
    expect(writeTemplateDraft(input({ startup: { ...input().startup, oneLiner: null, sectors: [] } })).body).toContain("I'd like to help build Example Co, and I saw you're hiring.");
  });

  it("mentions hiring only when the startup has a hiring signal", () => {
    expect(writeTemplateDraft(input()).body).toContain("and I saw you're hiring");
    expect(writeTemplateDraft(input({ startup: { ...input().startup, hiringSignal: null } })).body).not.toContain("hiring");
  });

  it("drops optional detail until a long draft fits under 120 words", () => {
    const long = "Platform ".repeat(10).trim();
    const companies = ["Alpha Labs", "Beta Systems", "Gamma Works"].map((c) => fact("company", c, c.toLowerCase()));
    const stack = ["TypeScript", "Go", "Rust", "Python", "Java"].map((s) => ev("stack", s, s));
    const d = writeTemplateDraft(
      input({
        sender: { fullName: "Riya Venkataraman Subramanian Iyer" },
        facts: [...input().facts, ...companies],
        startup: { ...input().startup, name: "Very Long Startup Name Technologies", oneLiner: long },
        reasonEvidence: [stack[0], ev("sector", "Developer tools", "Developer tools")],
        evidence: [...stack, ev("sector", "Developer tools", "Developer tools"), ev("stage", "Seed", "Seed")],
      }),
    );
    expect(wordCount(d.body)).toBeLessThanOrEqual(MAX_TEMPLATE_WORDS);
  });
});

describe("helpers", () => {
  it("cleans one-liners", () => {
    expect(cleanOneLiner("Building Job driven Virtual Tech University for India 🇮🇳")).toBe("Building Job driven Virtual Tech University for India");
    expect(cleanOneLiner("Hire the best AI Sales employees | AI SDR | AI RevOps")).toBe("Hire the best AI Sales employees");
    expect(cleanOneLiner("Your AI butler that understands you really well and proactively acts…")).toBe("Your AI butler that understands you really well and proactively acts");
    expect(cleanOneLiner("Your best friend in production.")).toBe("Your best friend in production");
    expect(cleanOneLiner(null)).toBeNull();
    expect(cleanOneLiner("x".repeat(120))).toBeNull();
  });

  it("joins lists and strips legal suffixes", () => {
    expect(joinList(["a"])).toBe("a");
    expect(joinList(["a", "b"])).toBe("a and b");
    expect(joinList(["a", "b", "c"])).toBe("a, b and c");
    expect(displayOrg("Pixelcraft Labs Pvt Ltd")).toBe("Pixelcraft Labs");
    expect(displayOrg("Razorpay")).toBe("Razorpay");
  });
});
