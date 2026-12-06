import { describe, expect, it } from "vitest";
import { normalizeOrg, normalizeSectors, normalizeStack, splitName, toRows, type SeedStartup } from "@/lib/seed";

describe("seed normalisation", () => {
  it("maps stack and sectors onto lib/cv ids", () => {
    expect(normalizeStack(["Next.js", "nextjs", "TypeScript", "Node.js", "PostgreSQL"])).toEqual([
      "nextjs",
      "typescript",
      "nodejs",
      "postgres",
    ]);
    expect(normalizeSectors(["devtools", "Developer tools", "fintech"])).toEqual(["devtools", "fintech"]);
  });

  it("normalises founder orgs the same way as CV facts", () => {
    expect(normalizeOrg("education", "IIT Bombay")).toBe("iit-bombay");
    expect(normalizeOrg("education", "Indian Institute of Technology Bombay")).toBe("iit-bombay");
    expect(normalizeOrg("education", "BITS Pilani")).toBe("bits-pilani");
    expect(normalizeOrg("work", "Razorpay Pvt Ltd")).toBe("razorpay");
  });

  it("splits names, including single-letter surnames", () => {
    expect(splitName("Abhishek E")).toEqual({ firstName: "Abhishek", lastName: "E" });
    expect(splitName("Vimal Singh Rathore")).toEqual({ firstName: "Vimal", lastName: "Singh Rathore" });
    expect(splitName("Madonna")).toEqual({ firstName: "Madonna", lastName: null });
  });

  it("builds person rows with sources from every fact", () => {
    const page = "https://www.ycombinator.com/companies/example";
    const news = "https://example.com/news";
    const s: SeedStartup = {
      slug: "example",
      name: "Example",
      domain: "example.com",
      website: "https://example.com",
      city: "bengaluru",
      sectors: ["devtools"],
      stage: "seed",
      stage_basis: "named_round: test",
      founded_year: 2024,
      team_size: "1-10",
      tech_stack: ["React"],
      hiring_signal: null,
      remote_ok: true,
      why_me: "test",
      generic_email: null,
      one_liner: "test",
      yc_batch: null,
      sources: [{ url: page }, { url: news }],
      verified_at: "2026-12-06",
      founders: [
        {
          full_name: "Asha Rao",
          role: "Founder/CTO",
          is_technical: true,
          bio: null,
          experiences: [{ kind: "education", org: "IIT Madras", source_url: news }],
          public_urls: { company_page: page },
          public_email: null,
        },
      ],
    };
    const { startup, people } = toRows(s);
    expect(startup.techStack).toEqual(["react"]);
    expect(people[0]!.sources.map((x) => x.url)).toEqual([page, news]);
    expect(people[0]!.experiences[0]).toMatchObject({ orgNormalized: "iit-madras", title: null, sourceUrl: news });
    expect(people[0]!.city).toBe("bengaluru");
  });
});
