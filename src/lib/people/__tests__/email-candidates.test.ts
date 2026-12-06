import { describe, expect, it } from "vitest";
import { shouldMaskEmails } from "@/lib/emailfind/mask";
import { toEmailCandidatesDTO } from "../email-candidates";

const row = (address: string, confidence: number) => ({
  id: crypto.randomUUID(),
  personId: "p1",
  address,
  pattern: "first",
  origin: "pattern" as const,
  mxOk: true,
  mxProvider: "google" as const,
  smtpResult: "not_checked" as const,
  confidence,
  evidence: ["Pattern first@ prior: +30", "MX found (Google Workspace): +10"],
  checkedAt: new Date("2026-12-06T09:00:00Z"),
  createdAt: new Date("2026-12-06T09:00:00Z"),
});

describe("toEmailCandidatesDTO", () => {
  const rows = [row("ayush.agarwal@dodopayments.com", 35), row("ayush@dodopayments.com", 40)];

  it("shows full addresses locally, strongest first, with bands", () => {
    const dto = toEmailCandidatesDTO(rows, false);
    expect(dto.masked).toBe(false);
    expect(dto.items.map((i) => [i.address, i.band])).toEqual([
      ["ayush@dodopayments.com", "guess"],
      ["ayush.agarwal@dodopayments.com", "guess"],
    ]);
    expect(dto.checkedAt).toBe("2026-12-06T09:00:00.000Z");
  });

  it("masks every local part when hosted, leaving nothing guessable in the payload", () => {
    for (const env of [{ HOSTED: "1" }, { NODE_ENV: "production" }]) {
      const dto = toEmailCandidatesDTO(rows, shouldMaskEmails(env));
      expect(dto.masked).toBe(true);
      expect(dto.items.map((i) => i.address)).toEqual(["a****@dodopayments.com", "a****@dodopayments.com"]);
      expect(JSON.stringify(dto)).not.toMatch(/ayush/);
    }
  });

  it("is empty before the finder runs", () => {
    expect(toEmailCandidatesDTO([], true)).toEqual({ masked: true, checkedAt: null, items: [] });
  });
});
