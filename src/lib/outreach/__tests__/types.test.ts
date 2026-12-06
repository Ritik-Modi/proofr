import { describe, expect, it } from "vitest";
import { patchOutreachSchema, postEventSchema } from "../types";

describe("patchOutreachSchema", () => {
  it("accepts camelCase and the column names", () => {
    expect(patchOutreachSchema.parse({ nextStep: " Send GitHub ", nextStepOn: "2026-12-10" })).toMatchObject({ nextStep: "Send GitHub", nextStepOn: "2026-12-10" });
    expect(patchOutreachSchema.parse({ next_step: "Call", next_step_on: "2026-12-10" })).toMatchObject({ nextStep: "Call", nextStepOn: "2026-12-10" });
  });

  it("clears with null or empty text", () => {
    expect(patchOutreachSchema.parse({ notes: "  " })).toMatchObject({ notes: null });
    expect(patchOutreachSchema.parse({ nextStepOn: null })).toMatchObject({ nextStepOn: null });
  });

  it("rejects bad dates, unknown statuses and empty bodies", () => {
    expect(patchOutreachSchema.safeParse({ nextStepOn: "10/12/2026" }).success).toBe(false);
    expect(patchOutreachSchema.safeParse({ nextStepOn: "2026-13-40" }).success).toBe(false);
    expect(patchOutreachSchema.safeParse({ status: "emailed" }).success).toBe(false);
    expect(patchOutreachSchema.safeParse({}).success).toBe(false);
  });
});

describe("postEventSchema", () => {
  it("needs text for a note, and outcome only on closed", () => {
    expect(postEventSchema.safeParse({ type: "note" }).success).toBe(false);
    expect(postEventSchema.safeParse({ type: "note", text: "Called" }).success).toBe(true);
    expect(postEventSchema.safeParse({ type: "closed", outcome: "won" }).success).toBe(true);
    expect(postEventSchema.safeParse({ type: "replied", outcome: "won" }).success).toBe(false);
  });

  it("does not allow app-owned events", () => {
    for (const type of ["drafted", "edited", "test_sent", "next_step"]) expect(postEventSchema.safeParse({ type }).success).toBe(false);
  });
});
