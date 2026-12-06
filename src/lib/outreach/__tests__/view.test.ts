import { describe, expect, it } from "vitest";
import { eventDetail, viewOutreach } from "../view";

const d = (s: string) => new Date(s);
const ev = (type: string, at: string, payload: Record<string, unknown> = {}) => ({ type, createdAt: d(at), payload });

describe("viewOutreach", () => {
  const events = [
    ev("drafted", "2026-11-28T09:00:00Z"),
    ev("test_sent", "2026-11-28T09:05:00Z", { transport: "ethereal" }),
    ev("marked_sent", "2026-11-29T10:00:00Z"),
  ];

  it("applies the follow-up rule from the marked_sent event", () => {
    const v = viewOutreach({ status: "sent", nextStepOn: null }, events, d("2026-12-06T10:00:00Z"));
    expect(v.status).toBe("follow_up_due");
    expect(v.sentAt).toBe("2026-11-29T10:00:00.000Z");
    expect(v.followUpDueOn).toBe("2026-12-04T10:00:00.000Z");
    expect(v.allowedNext).toContain("followed_up");
    expect(v.lastEvent).toEqual({ type: "marked_sent", at: "2026-11-29T10:00:00.000Z", detail: null });
  });

  it("keeps sent before the 5 days are up, with the due date shown", () => {
    const v = viewOutreach({ status: "sent", nextStepOn: null }, events, d("2026-12-01T10:00:00Z"));
    expect(v.status).toBe("sent");
    expect(v.followUpDueOn).toBe("2026-12-04T10:00:00.000Z");
  });

  it("stops the rule once a reply moved the status", () => {
    const v = viewOutreach({ status: "replied", nextStepOn: null }, [...events, ev("replied", "2026-12-01T08:00:00Z", { text: "Happy to chat" })], d("2026-12-20T10:00:00Z"));
    expect(v.status).toBe("replied");
    expect(v.followUpDueOn).toBeNull();
    expect(v.lastEvent?.detail).toBe("Happy to chat");
  });

  it("flags an overdue next step on an open thread", () => {
    expect(viewOutreach({ status: "replied", nextStepOn: "2026-12-05" }, events, d("2026-12-06T10:00:00Z")).overdue).toBe(true);
    expect(viewOutreach({ status: "closed", nextStepOn: "2026-12-05" }, events, d("2026-12-06T10:00:00Z")).overdue).toBe(false);
  });

  it("handles a row with no events", () => {
    const v = viewOutreach({ status: "drafted", nextStepOn: null }, [], d("2026-12-06T10:00:00Z"));
    expect(v).toMatchObject({ status: "drafted", sentAt: null, lastEvent: null, followUpDueOn: null, overdue: false });
  });
});

describe("eventDetail", () => {
  it("summarises each event type", () => {
    expect(eventDetail(ev("note", "2026-12-01T00:00:00Z", { text: "x".repeat(100) }))).toHaveLength(80);
    expect(eventDetail(ev("test_sent", "2026-12-01T00:00:00Z", { transport: "mailpit" }))).toBe("via mailpit");
    expect(eventDetail(ev("closed", "2026-12-01T00:00:00Z", { outcome: "no_fit" }))).toBe("no fit");
    expect(eventDetail(ev("next_step", "2026-12-01T00:00:00Z", { nextStep: "Send portfolio" }))).toBe("Send portfolio");
    expect(eventDetail(ev("edited", "2026-12-01T00:00:00Z", { fields: ["body"] }))).toBeNull();
  });
});
