// The four steps the sidebar tracks, and when each one counts as done.
// Pure: the counts come from lib/progress/store.ts.

export type ProgressCounts = {
  /** Facts you confirmed on Start (0 until you press Confirm). */
  confirmedFacts: number;
  /** Founders ranked for you. */
  ranked: number;
  drafts: number;
  /** Successful test sends to yourself. */
  testSends: number;
  /** Outreach rows you moved past the app-owned statuses (sent, replied, ...). */
  tracked: number;
};

export type StepId = "start" | "people" | "drafts" | "pipeline";
export type StepState = { id: StepId; href: string; label: string; done: boolean; detail: string };

export function progressSteps(c: ProgressCounts): StepState[] {
  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  return [
    {
      id: "start",
      href: "/start",
      label: "Add background",
      done: c.confirmedFacts > 0,
      detail: c.confirmedFacts ? `${plural(c.confirmedFacts, "fact")} confirmed` : "Upload a CV and confirm",
    },
    {
      id: "people",
      href: "/people",
      label: "Find founders",
      done: c.confirmedFacts > 0 && c.ranked > 0,
      detail: c.ranked ? `${c.ranked} ranked for you` : "Ranked on your facts",
    },
    {
      id: "drafts",
      href: "/drafts",
      label: "Review and send",
      done: c.testSends > 0,
      detail: c.testSends ? `${plural(c.testSends, "test send")} to you` : c.drafts ? `${plural(c.drafts, "draft")}, no test send yet` : "Draft and test-send to you",
    },
    {
      id: "pipeline",
      href: "/pipeline",
      label: "Track",
      done: c.tracked > 0,
      detail: c.tracked ? `${plural(c.tracked, "founder")} tracked` : "Log what happened next",
    },
  ];
}

export type ProgressResponse = {
  steps: StepState[];
  /** Where test sends go: your own address, or null when sending is disabled. */
  testRecipient: string | null;
};
