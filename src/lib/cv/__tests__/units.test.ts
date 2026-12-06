import { describe, expect, it } from "vitest";
import { answersSchema, looksLikePhone, normalizeFact, parseAnswers, redactContacts, splitSections } from "@/lib/cv";

describe("looksLikePhone / redactContacts", () => {
  it.each(["+91 98765 43210", "98765-43210", "9876543210", "+1 (415) 555-0100", "0141-2345678", "919876543210"])(
    "flags %s",
    (s) => expect(looksLikePhone(s)).toBe(true),
  );
  it.each(["2022 - 2026", "2019 2023", "10 2022 - 2026", "1234567890"])("keeps %s", (s) =>
    expect(looksLikePhone(s)).toBe(false),
  );
  it("redacts inline", () => {
    expect(redactContacts("Call +91 98765 43210 or a@b.co, CGPA 8.4/10 2022 - 2026")).toBe(
      "Call [phone removed] or [email removed], CGPA 8.4/10 2022 - 2026",
    );
  });
});

describe("splitSections", () => {
  it("recognises heading variants and inline headings", () => {
    const s = splitSections("Jane Doe\nWORK EXPERIENCE\nA at B 2020 - 2021\nTools & Technologies\nReact\nEducation: IIT Delhi");
    expect(s.header).toEqual(["Jane Doe"]);
    expect(s.experience).toEqual(["A at B 2020 - 2021"]);
    expect(s.skills).toEqual(["React"]);
    expect(s.education).toEqual(["IIT Delhi"]);
  });
});

describe("normalizeFact", () => {
  it.each([
    ["skill", "next", "Next.js", "nextjs"],
    ["skill", "NodeJS", "Node.js", "nodejs"],
    ["skill", "Elixir", "Elixir", "elixir"],
    ["education", "JECRC", "JECRC University", "jecrc-university"],
    ["education", "B.Tech, IIT Bombay", "IIT Bombay", "iit-bombay"],
    ["location", "Bangalore", "Bengaluru", "bengaluru"],
    ["interest", "fintech", "Fintech", "fintech"],
    ["stage", "Series A", "Series A", "series-a"],
    ["company", "Novxarc Technologies Private Limited", "Novxarc Technologies Private Limited", "novxarc-technologies"],
    ["company", "Razorpay Software Pvt. Ltd.", "Razorpay Software Pvt. Ltd.", "razorpay-software"],
  ] as const)("%s %s", (kind, raw, value, normalized) => {
    expect(normalizeFact(kind, raw)).toEqual({ kind, value, normalized });
  });
});

describe("parseAnswers", () => {
  const facts = parseAnswers(
    answersSchema.parse({
      background: "Grew up in Kota, Rajasthan. Studied B.Tech at JECRC University in Jaipur.",
      outsideWork: "I play competitive chess, run a fintech newsletter and contribute to open source",
      lookingFor: "Early-stage AI or dev tools teams in Bangalore",
      sectors: ["edtech", "not-a-sector"],
      stages: ["seed"],
      cities: ["jaipur"],
      remoteOk: true,
    }),
  );
  const pick = (kind: string) => facts.filter((f) => f.kind === kind).map((f) => f.normalized);

  it("reads college and hometown, not the city of study", () => {
    expect(pick("education")).toEqual(["jecrc-university"]);
    expect(pick("hometown")).toEqual(["kota"]);
  });

  it("turns clauses into activities", () => {
    expect(facts.filter((f) => f.kind === "activity").map((f) => f.value)).toEqual([
      "Play competitive chess",
      "Run a fintech newsletter",
      "Contribute to open source",
    ]);
  });

  it("merges picked and mentioned sectors, stages and cities, dropping unknown ids", () => {
    expect(pick("interest").sort()).toEqual(["ai", "devtools", "edtech", "fintech"]);
    expect(pick("stage")).toEqual(["seed"]);
    expect(pick("location").sort()).toEqual(["bengaluru", "jaipur", "remote"]);
  });
});
