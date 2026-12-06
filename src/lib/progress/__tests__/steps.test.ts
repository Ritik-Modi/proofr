import { describe, expect, it } from "vitest";
import { progressSteps } from "../steps";

const zero = { confirmedFacts: 0, ranked: 0, drafts: 0, testSends: 0, tracked: 0 };

describe("progressSteps", () => {
  it("starts with nothing done", () => {
    expect(progressSteps(zero).map((s) => s.done)).toEqual([false, false, false, false]);
  });

  it("marks each step from its own count", () => {
    const steps = progressSteps({ confirmedFacts: 12, ranked: 71, drafts: 3, testSends: 1, tracked: 0 });
    expect(steps.map((s) => s.done)).toEqual([true, true, true, false]);
    expect(steps[1].detail).toBe("71 ranked for you");
    expect(steps[2].detail).toBe("1 test send to you");
  });

  it("does not count stale matches once no facts are confirmed", () => {
    expect(progressSteps({ ...zero, ranked: 71 })[1].done).toBe(false);
  });

  it("says when drafts exist but nothing was test-sent", () => {
    const drafts = progressSteps({ ...zero, confirmedFacts: 3, ranked: 5, drafts: 2 })[2];
    expect(drafts.done).toBe(false);
    expect(drafts.detail).toBe("2 drafts, no test send yet");
  });
});
