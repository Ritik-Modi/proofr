import { describe, expect, it, vi } from "vitest";
import {
  applyPattern,
  asciiToken,
  bandOf,
  classifyHost,
  classifyMx,
  createReacherClient,
  emailStats,
  findCandidates,
  generateCandidates,
  inferDomainFormats,
  inferPatterns,
  isGenericAddress,
  lookupMx,
  lookupMxAll,
  mapReacher,
  maskAddress,
  parseName,
  PATTERNS,
  readReacherConfig,
  ReacherRefused,
  scoreCandidate,
  shouldMaskEmails,
  spellingVariants,
  type MxResult,
} from "@/lib/emailfind";

const locals = (name: string, hint?: { first?: string; last?: string }) =>
  generateCandidates(parseName(name, hint), "x.ai").map((c) => `${c.pattern}:${c.localPart}`);

describe("parseName", () => {
  it("splits a plain two-part name", () => {
    expect(parseName("Priya Sharma")).toMatchObject({ first: "priya", firstInitial: "p", last: "sharma", lastInitial: "s", lastJoined: null });
  });

  it("handles single names", () => {
    const n = parseName("Abhishek");
    expect(n).toMatchObject({ first: "abhishek", last: null, lastInitial: null });
    expect(n.notes.join()).toMatch(/Single name/);
  });

  it("keeps initials as initials ('A. Kumar', 'R.K. Sharma', 'Abhishek E')", () => {
    expect(parseName("A. Kumar")).toMatchObject({ first: null, firstInitial: "a", last: "kumar" });
    expect(parseName("R.K. Sharma")).toMatchObject({ first: null, firstInitial: "r", last: "sharma", middle: [] });
    expect(parseName("Abhishek E", { first: "Abhishek", last: "E" })).toMatchObject({ first: "abhishek", last: null, lastInitial: "e" });
  });

  it("uses the last token of a multi-part surname and keeps the joined form", () => {
    const n = parseName("Manas Kumar Verma", { first: "Manas", last: "Kumar Verma" });
    expect(n).toMatchObject({ first: "manas", last: "verma", lastJoined: "kumarverma", middle: [] });
    // Without the seed's hint, "Kumar" is a middle name.
    expect(parseName("Vimal Singh Rathore")).toMatchObject({ last: "rathore", lastJoined: null, middle: ["singh"] });
  });

  it("drops honorifics and suffixes", () => {
    expect(parseName("Dr. Neha Gupta")).toMatchObject({ first: "neha", last: "gupta" });
    expect(parseName("Shri Ramesh Iyer Jr")).toMatchObject({ first: "ramesh", last: "iyer" });
    expect(parseName("Smt. Lakshmi").first).toBe("lakshmi");
    // A title that is the only word left is kept.
    expect(parseName("Dr").first).toBe("dr");
  });

  it("strips diacritics and punctuation", () => {
    expect(asciiToken("Āditya")).toBe("aditya");
    expect(parseName("Sāṁkhya D'Souza")).toMatchObject({ first: "samkhya", last: "dsouza" });
    expect(parseName("Abdul-Rahman Khan").first).toBe("abdulrahman");
  });

  it("gives transliteration variants", () => {
    expect(spellingVariants("siddharth")).toEqual(["siddhart", "siddarth"]);
    expect(spellingVariants("preeti")).toContain("priti");
    expect(spellingVariants("ashwin")).toContain("ashvin");
    expect(spellingVariants("abc")).toEqual([]);
  });
});

describe("patterns", () => {
  it("are in the PLAN order with the PLAN priors", () => {
    expect(PATTERNS.map((p) => [p.id, p.prior])).toEqual([
      ["first", 30],
      ["first.last", 25],
      ["firstlast", 15],
      ["f.last", 12],
      ["flast", 10],
      ["first_last", 8],
      ["last", 6],
      ["first.l", 5],
    ]);
  });

  it("generates all eight for a full name", () => {
    expect(locals("Priya Sharma")).toEqual([
      "first:priya",
      "first.last:priya.sharma",
      "firstlast:priyasharma",
      "f.last:p.sharma",
      "flast:psharma",
      "first_last:priya_sharma",
      "last:sharma",
      "first.l:priya.s",
    ]);
  });

  it("only uses what the name has", () => {
    expect(locals("Abhishek")).toEqual(["first:abhishek"]);
    expect(locals("A. Kumar")).toEqual(["f.last:a.kumar", "flast:akumar", "last:kumar"]);
    expect(locals("Abhishek E", { first: "Abhishek", last: "E" })).toEqual(["first:abhishek", "first.l:abhishek.e"]);
  });

  it("adds the joined multi-part surname at a low prior", () => {
    const c = generateCandidates(parseName("Manas Kumar Verma", { last: "Kumar Verma" }), "www.AlgoUniversity.com");
    expect(c[0].address).toBe("manas@algouniversity.com");
    const joined = c.filter((x) => x.localPart.includes("kumarverma"));
    expect(joined.map((x) => [x.localPart, x.prior])).toEqual([
      ["manas.kumarverma", 5],
      ["manaskumarverma", 5],
    ]);
  });

  it("adds spelling variants only when asked", () => {
    const n = parseName("Siddharth Jain");
    expect(generateCandidates(n, "x.ai").some((c) => c.notes.length)).toBe(false);
    const v = generateCandidates(n, "x.ai", { spellingVariants: true }).filter((c) => c.notes.length);
    expect(v.length).toBeGreaterThan(0);
    expect(v.every((c) => c.pattern === "first" && c.prior === 5)).toBe(true);
  });

  it("dedupes addresses, keeping the higher prior", () => {
    // first == last gives the same local part for "first" and "last".
    const c = generateCandidates(parseName("Kumar Kumar"), "x.ai");
    const kumar = c.filter((x) => x.localPart === "kumar");
    expect(kumar).toHaveLength(1);
    expect(kumar[0].pattern).toBe("first");
  });
});

describe("corroboration", () => {
  const priya = parseName("Priya Sharma");
  it("infers the pattern of a known address", () => {
    expect(inferPatterns("priya.sharma", priya)).toEqual(["first.last"]);
    expect(inferPatterns("psharma", priya)).toEqual(["flast"]);
    expect(inferPatterns("ceo", priya)).toEqual([]);
    expect(inferPatterns("manas.kumarverma", parseName("Manas Kumar Verma", { last: "Kumar Verma" }))).toEqual(["first.last"]);
  });

  it("finds each domain's format and ignores generic or unnamed addresses", () => {
    const f = inferDomainFormats([
      { address: "Priya.Sharma@x.ai", name: priya },
      { address: "hello@x.ai", name: priya },
      { address: "rahul@y.in", name: null },
      { address: "rahul.k@z.dev", name: parseName("Rahul Kapoor") },
    ]);
    expect([...f.keys()]).toEqual(["x.ai", "z.dev"]);
    expect(f.get("x.ai")).toMatchObject({ pattern: "first.last", from: ["priya.sharma@x.ai"], conflicts: [] });
    expect(f.get("z.dev")?.pattern).toBe("first.l");
  });

  it("takes the majority format and records conflicts", () => {
    const f = inferDomainFormats([
      { address: "anil.b@x.ai", name: parseName("Anil Bose") },
      { address: "chitra.d@x.ai", name: parseName("Chitra Das") },
      { address: "esha@x.ai", name: parseName("Esha Rao") },
    ]);
    expect(f.get("x.ai")).toMatchObject({ pattern: "first.l", conflicts: ["first"] });
  });

  it("recognises generic addresses", () => {
    expect(isGenericAddress("hello@x.ai")).toBe(true);
    expect(isGenericAddress("team+jobs@x.ai")).toBe(true);
    expect(isGenericAddress("priya@x.ai")).toBe(false);
  });
});

describe("MX", () => {
  it("classifies providers", () => {
    expect(classifyHost("aspmx.l.google.com.")).toBe("google");
    expect(classifyHost("alt1.aspmx.l.google.com")).toBe("google");
    expect(classifyHost("x-ai.mail.protection.outlook.com")).toBe("microsoft");
    expect(classifyHost("mx.zoho.in")).toBe("zoho");
    expect(classifyHost("mx2.zohomail.com")).toBe("zoho");
    expect(classifyHost("mx1.improvmx.com")).toBe("other");
    expect(classifyHost("notgoogle.com")).toBe("other");
    expect(classifyMx([])).toBe("none");
    expect(classifyMx([{ exchange: "mx.zoho.in", priority: 20 }, { exchange: "aspmx.l.google.com", priority: 1 }])).toBe("google");
  });

  it("looks up with an injected resolver", async () => {
    const r = await lookupMx("www.X.ai", async (d) => {
      expect(d).toBe("x.ai");
      return [
        { exchange: "alt1.aspmx.l.google.com", priority: 5 },
        { exchange: "aspmx.l.google.com", priority: 1 },
      ];
    });
    expect(r).toEqual({ domain: "x.ai", ok: true, provider: "google", hosts: ["aspmx.l.google.com", "alt1.aspmx.l.google.com"] });
  });

  it("separates 'no MX' from 'lookup failed'", async () => {
    const fail = (code: string) => async () => {
      throw Object.assign(new Error(code), { code });
    };
    expect(await lookupMx("x.ai", fail("ENODATA"))).toMatchObject({ ok: false, provider: "none" });
    expect(await lookupMx("x.ai", fail("ENOTFOUND"))).toMatchObject({ ok: false, provider: "none" });
    expect(await lookupMx("x.ai", fail("ETIMEOUT"))).toMatchObject({ ok: null, provider: null, error: "ETIMEOUT" });
    // RFC 7505 null MX.
    expect(await lookupMx("x.ai", async () => [{ exchange: "", priority: 0 }])).toMatchObject({ ok: false, provider: "none" });
  });

  it("looks up each domain once and paces lookups", async () => {
    const resolve = vi.fn(async () => [{ exchange: "mx.zoho.in", priority: 10 }]);
    const sleep = vi.fn(async () => {});
    const cache = await lookupMxAll(["a.in", "www.a.in", "b.in", "a.in"], { resolve, delayMs: 300, sleep });
    expect(resolve).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep).toHaveBeenCalledWith(300);
    expect([...cache.keys()]).toEqual(["a.in", "b.in"]);
  });
});

describe("scoreCandidate and bands", () => {
  it("follows the PLAN table", () => {
    expect(scoreCandidate({ pattern: "first", mxOk: true, mxProvider: "google" }).confidence).toBe(40);
    expect(scoreCandidate({ pattern: "first.last", mxOk: true }).confidence).toBe(35);
    expect(scoreCandidate({ pattern: "first.last", corroborated: true, mxOk: true }).confidence).toBe(75);
    expect(scoreCandidate({ pattern: "first", corroborated: true, mxOk: true, smtp: "deliverable" }).confidence).toBe(100);
    expect(scoreCandidate({ pattern: "first", corroborated: true, mxOk: true, smtp: "catch_all" }).confidence).toBe(60);
    expect(scoreCandidate({ pattern: "first", mxOk: true, smtp: "undeliverable" }).confidence).toBe(0);
    expect(scoreCandidate({ pattern: "first", mxOk: false }).confidence).toBe(0);
    expect(scoreCandidate({ pattern: "first", mxOk: null }).confidence).toBe(30);
    expect(scoreCandidate({ published: true, mxOk: true }).confidence).toBe(90);
    expect(scoreCandidate({ published: true, mxOk: false }).confidence).toBe(0);
    expect(scoreCandidate({ pattern: "first", prior: 5, mxOk: true }).confidence).toBe(15);
  });

  it("explains every rule that fired", () => {
    const s = scoreCandidate({ pattern: "first", mxOk: true, mxProvider: "zoho" });
    expect(s.evidence).toEqual(["Pattern first@ prior: +30", "MX found (Zoho Mail): +10", "Not SMTP-checked (we never probe founder mail servers)"]);
  });

  it("bands at 80 and 50, with no MX separate", () => {
    expect(bandOf(80)).toBe("likely");
    expect(bandOf(79)).toBe("possible");
    expect(bandOf(50)).toBe("possible");
    expect(bandOf(49)).toBe("guess");
    expect(bandOf(0, "none")).toBe("no_mx");
    expect(bandOf(0, null)).toBe("guess");
  });
});

describe("findCandidates", () => {
  const mx: MxResult = { domain: "x.ai", ok: true, provider: "google", hosts: ["aspmx.l.google.com"] };

  it("stops at a published address", () => {
    const c = findCandidates({ fullName: "Priya Sharma", domain: "x.ai", publicEmail: "Priya@X.ai", publicEmailSource: "https://x.ai/team" }, { mx });
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ address: "priya@x.ai", origin: "public_page", confidence: 90, band: "likely", pattern: null });
    expect(c[0].evidence[0]).toContain("https://x.ai/team");
  });

  it("ignores a generic 'published' address and falls back to patterns", () => {
    const c = findCandidates({ fullName: "Priya Sharma", domain: "x.ai", publicEmail: "hello@x.ai" }, { mx });
    expect(c.length).toBe(8);
    expect(c[0]).toMatchObject({ address: "priya@x.ai", origin: "pattern", confidence: 40, band: "guess" });
  });

  it("boosts the corroborated format for co-founders", () => {
    const formats = inferDomainFormats([{ address: "rahul.kapoor@x.ai", name: parseName("Rahul Kapoor") }]);
    const c = findCandidates({ fullName: "Priya Sharma", domain: "x.ai" }, { mx, format: formats.get("x.ai") });
    expect(c[0]).toMatchObject({ address: "priya.sharma@x.ai", origin: "corroborated", confidence: 75, band: "possible" });
    expect(c[0].evidence.at(-1)).toMatch(/first\.last@ from 1 published/);
    expect(c.filter((x) => x.origin === "corroborated")).toHaveLength(1);
  });

  it("does not corroborate when the domain's addresses disagree", () => {
    const formats = inferDomainFormats([
      { address: "rahul.kapoor@x.ai", name: parseName("Rahul Kapoor") },
      { address: "esha@x.ai", name: parseName("Esha Rao") },
    ]);
    const c = findCandidates({ fullName: "Priya Sharma", domain: "x.ai" }, { mx, format: formats.get("x.ai") });
    expect(c.every((x) => x.origin === "pattern")).toBe(true);
  });

  it("scores everything 0 on a domain without MX", () => {
    const c = findCandidates({ fullName: "Priya Sharma", domain: "x.ai" }, { mx: { domain: "x.ai", ok: false, provider: "none", hosts: [] } });
    expect(c.every((x) => x.confidence === 0 && x.band === "no_mx")).toBe(true);
  });

  it("carries name notes into the evidence", () => {
    const c = findCandidates({ fullName: "Dr. A. Kumar", domain: "x.ai" }, { mx });
    expect(c.map((x) => x.address)).toEqual(["a.kumar@x.ai", "akumar@x.ai", "kumar@x.ai"]);
    expect(c[0].evidence.join(" ")).toMatch(/Dropped "Dr\."/);
  });
});

describe("masking", () => {
  it("masks the local part", () => {
    expect(maskAddress("abhishek@ressl.ai")).toBe("a****@ressl.ai");
    expect(maskAddress("a@x.in")).toBe("a****@x.in");
    expect(maskAddress("broken")).toBe("****");
  });

  it("masks when hosted or in production", () => {
    expect(shouldMaskEmails({ HOSTED: "1" })).toBe(true);
    expect(shouldMaskEmails({ NODE_ENV: "production" })).toBe(true);
    expect(shouldMaskEmails({ NODE_ENV: "development" })).toBe(false);
    expect(shouldMaskEmails({ NODE_ENV: "test", HOSTED: "" })).toBe(false);
  });
});

describe("emailStats", () => {
  it("counts bands per founder (best candidate) and providers per domain", () => {
    const s = emailStats([
      { personId: "p1", domain: "a.in", confidence: 40, mxProvider: "google", smtpResult: "not_checked" },
      { personId: "p1", domain: "a.in", confidence: 75, mxProvider: "google", smtpResult: "not_checked" },
      { personId: "p2", domain: "b.in", confidence: 0, mxProvider: "none", smtpResult: "not_checked" },
      { personId: "p3", domain: "c.in", confidence: 90, mxProvider: "zoho", smtpResult: "deliverable" },
    ]);
    expect(s).toMatchObject({ candidates: 4, founders: 3, domains: 3, domainsWithMx: 2, notProbed: 3 });
    expect(s.foundersByBand).toEqual({ likely: 1, possible: 1, guess: 0, no_mx: 1 });
    expect(s.candidatesByBand).toEqual({ likely: 1, possible: 1, guess: 1, no_mx: 1 });
    expect(s.providers).toMatchObject({ google: 1, zoho: 1, none: 1, microsoft: 0, other: 0, unknown: 0 });
  });
});

describe("Reacher adapter", () => {
  it("is off without REACHER_URL", () => {
    expect(readReacherConfig({})).toBeNull();
    expect(readReacherConfig({ REACHER_URL: "http://localhost:8080/", REACHER_ALLOWED_DOMAINS: "Me.dev, " })).toEqual({
      url: "http://localhost:8080",
      allowedDomains: ["me.dev"],
      secret: undefined,
    });
  });

  it("maps Reacher verdicts", () => {
    expect(mapReacher({ is_reachable: "safe", smtp: { is_catch_all: false } })).toBe("deliverable");
    expect(mapReacher({ is_reachable: "invalid" })).toBe("undeliverable");
    expect(mapReacher({ is_reachable: "risky", smtp: { is_catch_all: true } })).toBe("catch_all");
    expect(mapReacher({ is_reachable: "risky" })).toBe("unknown");
    expect(mapReacher({ is_reachable: "unknown" })).toBe("unknown");
    expect(mapReacher({})).toBe("unknown");
  });

  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  const cfg = { url: "http://reacher.local", allowedDomains: ["me.dev"] };

  it("refuses domains outside the allowlist without calling fetch", async () => {
    const fetch = vi.fn();
    const c = createReacherClient(cfg, { fetch });
    await expect(c.check("founder@x.ai")).rejects.toBeInstanceOf(ReacherRefused);
    await expect(c.checkDomain("x.ai", ["founder@x.ai"])).rejects.toBeInstanceOf(ReacherRefused);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("probes a random address first and stops on a catch-all domain", async () => {
    const fetch = vi.fn(async () => json({ is_reachable: "risky", smtp: { is_catch_all: true } }));
    const c = createReacherClient(cfg, { fetch: fetch as unknown as typeof globalThis.fetch });
    const r = await c.checkDomain("me.dev", ["ritik@me.dev", "fake@me.dev"], { random: () => "x7k2q9" });
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://reacher.local/v0/check_email");
    expect(JSON.parse(init.body as string)).toEqual({ to_email: "x7k2q9@me.dev" });
    expect(r.catchAll).toBe(true);
    expect([...r.results.values()]).toEqual(["catch_all", "catch_all"]);
  });

  it("probes each address when the random one is rejected", async () => {
    const answers: Record<string, unknown> = {
      "x7k2q9@me.dev": { is_reachable: "invalid", smtp: { is_catch_all: false } },
      "ritik@me.dev": { is_reachable: "safe", smtp: { is_catch_all: false, is_deliverable: true } },
      "fake@me.dev": { is_reachable: "invalid" },
    };
    const fetch = vi.fn(async (_u: string, init: RequestInit) => json(answers[JSON.parse(init.body as string).to_email]));
    const c = createReacherClient(cfg, { fetch: fetch as unknown as typeof globalThis.fetch });
    const r = await c.checkDomain("me.dev", ["ritik@me.dev", "fake@me.dev"], { random: () => "x7k2q9" });
    expect(r.catchAll).toBe(false);
    expect(Object.fromEntries(r.results)).toEqual({ "ritik@me.dev": "deliverable", "fake@me.dev": "undeliverable" });
  });

  it("maps HTTP errors to unknown", async () => {
    const c = createReacherClient(cfg, { fetch: (async () => new Response("", { status: 500 })) as typeof globalThis.fetch });
    expect((await c.check("ritik@me.dev")).result).toBe("unknown");
  });
});

describe("applyPattern", () => {
  it("returns null when a part is missing", () => {
    expect(applyPattern("first.last", { first: "a", firstInitial: "a", last: null, lastInitial: null })).toBeNull();
  });
});
