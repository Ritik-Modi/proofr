import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCv, type ParsedFact } from "@/lib/cv";
import { extractPdfText } from "@/lib/cv/extract-pdf";
import { CLASSIC_CV, PASTED_CV, PIPES_CV } from "./fixtures";

const of = (facts: ParsedFact[], kind: ParsedFact["kind"]) =>
  facts.filter((f) => f.kind === kind).map((f) => f.normalized);

describe("parseCv: classic CAPS-heading CV", () => {
  const cv = parseCv(CLASSIC_CV);

  it("reads the header", () => {
    expect(cv.fullName).toBe("Priya Raghavan");
    expect(cv.headline).toBe("Backend developer | B.Tech IT, final year");
    expect(cv.city).toBe("Bengaluru");
  });

  it("finds the college and skips the school", () => {
    expect(of(cv.facts, "education")).toEqual(["pes-university"]);
  });

  it("reads 'Title at/@ Company' lines and ignores bullets", () => {
    expect(of(cv.facts, "company")).toEqual(["zerodha", "freshworks"]);
  });

  it("maps skills through aliases, including loose ones in the Skills section", () => {
    const skills = of(cv.facts, "skill");
    expect(skills).toEqual(expect.arrayContaining(["go", "java", "spring", "graphql", "postgres", "nodejs", "express", "kubernetes"]));
    expect(skills).not.toContain("javascript");
  });
});

describe("parseCv: pipe-separated two-column CV", () => {
  const cv = parseCv(PIPES_CV);

  it("title-cases an all-caps name", () => {
    expect(cv.fullName).toBe("Rohan Deshmukh");
    expect(cv.city).toBe("Pune");
  });

  it("reads 'Company | Title | Place | Dates' lines and strips legal suffixes", () => {
    expect(cv.facts.filter((f) => f.kind === "company")).toEqual([
      { kind: "company", value: "Pixel Pine Studios", normalized: "pixel-pine-studios" },
      { kind: "company", value: "Acme Analytics Pvt. Ltd", normalized: "acme-analytics" },
    ]);
  });

  it("uses the college alias dictionary", () => {
    expect(cv.facts).toContainEqual({ kind: "education", value: "Pune Institute of Computer Technology", normalized: "pict" });
  });

  it("reads 'Next' as Next.js only inside the Skills section", () => {
    expect(of(cv.facts, "skill")).toEqual(expect.arrayContaining(["nextjs", "react", "typescript", "tailwind", "redux", "figma"]));
  });
});

describe("parseCv: pasted plain text", () => {
  const cv = parseCv(PASTED_CV);

  it("handles 'Name:' prefixes and colon headings with inline content", () => {
    expect(cv.fullName).toBe("Kabir Singh Sethi");
    expect(of(cv.facts, "skill")).toEqual(expect.arrayContaining(["drizzle", "cpp", "aws", "docker"]));
  });

  it("maps the bare 'JECRC' alias to JECRC University", () => {
    expect(of(cv.facts, "education")).toEqual(["jecrc-university"]);
  });

  it("reads a company line above its title line, and em-dash lines", () => {
    expect(of(cv.facts, "company")).toEqual(["novabyte-labs", "gupta-and-sons-software"]);
  });

  it("adds the header city as a location fact", () => {
    expect(cv.facts).toContainEqual({ kind: "location", value: "Jaipur", normalized: "jaipur" });
  });
});

describe("parseCv: contact details are dropped", () => {
  it.each([CLASSIC_CV, PIPES_CV, PASTED_CV])("removes phones and emails from the stored text", (raw) => {
    const cv = parseCv(raw);
    expect(cv.text).not.toMatch(/\d{5}\s?\d{5}|\d{10}|91234-56789/);
    expect(cv.text).not.toMatch(/@example\.com/);
    expect(cv.text).toContain("[phone removed]");
    expect(JSON.stringify(cv.facts)).not.toMatch(/\d{6,}|removed/);
  });

  it("keeps year ranges", () => {
    expect(parseCv(PIPES_CV).text).toContain("2019 - 2023");
  });
});

describe("sample CV PDF (public/sample-cv.pdf)", () => {
  it("extracts and parses end to end", async () => {
    const bytes = new Uint8Array(readFileSync("public/sample-cv.pdf"));
    const cv = parseCv(await extractPdfText(bytes));
    expect(cv.fullName).toBe("Aarav Mehta");
    expect(cv.city).toBe("Jaipur");
    expect(of(cv.facts, "education")).toEqual(["mnit-jaipur"]);
    expect(of(cv.facts, "company")).toEqual(["razorpay", "pixelcraft-labs"]);
    expect(of(cv.facts, "skill")).toEqual(expect.arrayContaining(["typescript", "nextjs", "nodejs", "postgres", "react"]));
    expect(cv.text).not.toContain("98765");
  });

  it("rejects files that are not PDFs", async () => {
    await expect(extractPdfText(new TextEncoder().encode("hello world"))).rejects.toThrow(/not a PDF/);
  });
});
