// Optional Ollama rewrite: off without OLLAMA_URL, and any rewrite that adds
// a name, number or company, invents a shared claim or runs long falls back
// to the template. Ollama is mocked; no model is needed.
import { describe, expect, it, vi } from "vitest";
import { generateDraft, validateRewrite, writeTemplateDraft, type DraftInput } from "@/lib/draft";
import type { Evidence } from "@/lib/match";

const e: Evidence = { type: "company", userFact: "Razorpay", personFact: "Razorpay (Engineer)", sourceUrl: "https://example.com" };
const input: DraftInput = {
  sender: { fullName: "Riya Sharma" },
  facts: [
    { kind: "education", value: "IIT Bombay", normalized: "iit-bombay" },
    { kind: "company", value: "Razorpay", normalized: "razorpay" },
    { kind: "skill", value: "TypeScript", normalized: "typescript" },
  ],
  person: { fullName: "Ananya Rao", firstName: "Ananya" },
  startup: { name: "Example Co", oneLiner: "Testing tools for API teams", sectors: ["devtools"], stage: "seed", hiringSignal: null, sources: [] },
  reasonEvidence: [e],
  evidence: [e],
};
const neutralInput: DraftInput = { ...input, reasonEvidence: [], evidence: [] };

const template = writeTemplateDraft(input);
const neutral = writeTemplateDraft(neutralInput);
const facts = template.factsUsed.map((f) => f.value);

const GOOD = {
  subject: "Also worked at Razorpay, interested in joining Example Co",
  body: "Hi Ananya,\n\nI'm Riya Sharma. I studied at IIT Bombay, and we both worked at Razorpay.\n\nI'd like to help build Example Co (\"Testing tools for API teams\").\n\nWould you be open to a 15-minute call about joining the team? Happy to share what I've built.\n\nBest,\nRiya",
};

describe("validateRewrite", () => {
  it("accepts a reworded draft with the same facts", () => {
    expect(validateRewrite(GOOD, template, facts)).toEqual({ ok: true });
  });

  it("accepts common sentence-start words that aren't in the template", () => {
    const body = GOOD.body.replace("Best,", "Thanks,\nBest,").replace("Would you", "Really, would you");
    expect(validateRewrite({ ...GOOD, body }, template, facts)).toEqual({ ok: true });
  });

  it("rejects a new company", () => {
    const r = validateRewrite({ ...GOOD, body: GOOD.body.replace("Razorpay.", "Razorpay and Flipkart.") }, template, facts);
    expect(r).toMatchObject({ ok: false, reason: expect.stringContaining("Flipkart") });
  });

  it("rejects a new proper noun mid-sentence", () => {
    const r = validateRewrite({ ...GOOD, body: GOOD.body.replace("I studied at", "I live in Pune and studied at") }, template, facts);
    expect(r).toMatchObject({ ok: false, reason: expect.stringContaining("Pune") });
  });

  it("rejects a new proper noun at the start of a sentence", () => {
    const r = validateRewrite({ ...GOOD, body: GOOD.body.replace("I'd like", "Google taught me a lot. I'd like") }, template, facts);
    expect(r).toMatchObject({ ok: false, reason: expect.stringContaining("Google") });
  });

  it("rejects new numbers", () => {
    expect(validateRewrite({ ...GOOD, body: GOOD.body.replace("15-minute", "30-minute") }, template, facts)).toMatchObject({ ok: false, reason: expect.stringContaining("30") });
    expect(validateRewrite({ ...GOOD, body: GOOD.body.replace("I studied", "In 2023 I studied") }, template, facts)).toMatchObject({ ok: false, reason: expect.stringContaining("2023") });
  });

  it("rejects new names in the subject too", () => {
    expect(validateRewrite({ ...GOOD, subject: "Ex-Stripe engineer for Example Co" }, template, facts)).toMatchObject({ ok: false });
  });

  it("rejects bodies over 130 words, and empty output", () => {
    const long = `${GOOD.body} ${"really ".repeat(100)}`;
    expect(validateRewrite({ ...GOOD, body: long }, template, facts)).toMatchObject({ ok: false, reason: expect.stringContaining("words") });
    expect(validateRewrite({ subject: "", body: GOOD.body }, template, facts)).toMatchObject({ ok: false });
  });

  it("rejects a 'we both' claim when the template has no shared evidence", () => {
    const body = neutral.body.replace("Would you", "We both love building. Would you");
    expect(validateRewrite({ subject: neutral.subject, body }, neutral, neutral.factsUsed.map((f) => f.value))).toMatchObject({
      ok: false,
      reason: expect.stringContaining("shared"),
    });
  });
});

function ollama(response: unknown, status = 200) {
  return vi.fn(async () => new Response(JSON.stringify(response), { status, headers: { "content-type": "application/json" } }));
}

describe("generateDraft", () => {
  it("returns the template and never calls Ollama when OLLAMA_URL is unset", async () => {
    const fetch = ollama({ response: JSON.stringify(GOOD) });
    const d = await generateDraft(input, { url: undefined, fetch });
    expect(d.generator).toBe("template");
    expect(d.subject).toBe(template.subject);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("uses a rewrite that passes the validator", async () => {
    const fetch = ollama({ response: JSON.stringify(GOOD) });
    const d = await generateDraft(input, { url: "http://localhost:11434/", model: "test-model", fetch });
    expect(d.generator).toBe("ollama");
    expect(d.body).toBe(GOOD.body);
    expect(fetch).toHaveBeenCalledWith("http://localhost:11434/api/generate", expect.objectContaining({ method: "POST" }));
    const sent = JSON.parse((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(sent).toMatchObject({ model: "test-model", format: "json", stream: false });
    expect(sent.prompt).toContain(template.body);
    // Facts that no longer appear in the text are dropped from the checklist.
    expect(d.factsUsed.every((f) => `${d.subject}\n${d.body}`.toLowerCase().includes(f.value.toLowerCase()))).toBe(true);
  });

  it("falls back to the template when the rewrite adds a fact", async () => {
    const bad = { ...GOOD, body: GOOD.body.replace("Razorpay.", "Razorpay and Flipkart.") };
    const d = await generateDraft(input, { url: "http://ollama", fetch: ollama({ response: JSON.stringify(bad) }) });
    expect(d.generator).toBe("template");
    expect(d.body).toBe(template.body);
    expect(d.rewriteNote).toContain("Flipkart");
  });

  it("falls back on non-JSON output, a bad shape, HTTP errors and network errors", async () => {
    const cases = [
      ollama({ response: "Sure! Here is your email" }),
      ollama({ response: JSON.stringify({ text: "x" }) }),
      ollama({ nope: true }),
      ollama({}, 500),
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    ];
    for (const fetch of cases) {
      const d = await generateDraft(input, { url: "http://ollama", fetch });
      expect(d.generator).toBe("template");
      expect(d.body).toBe(template.body);
      expect(d.rewriteNote).toBeTruthy();
    }
  });
});
