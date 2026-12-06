import { describe, expect, it } from "vitest";
import { OUTREACH_STATUSES } from "@/db/schema";
import {
  FOLLOW_UP_DAYS,
  POSTABLE_EVENTS,
  SETTABLE_STATUSES,
  STATUS_EVENT,
  TRANSITIONS,
  canTransition,
  checkTransition,
  countByStatus,
  effectiveStatus,
  followUpDueAt,
  isOverdue,
  lastSentAt,
  todayIn,
} from "../status";

const day = 24 * 60 * 60 * 1000;
const sentAt = new Date("2026-12-01T10:00:00Z");
const after = (ms: number) => new Date(sentAt.getTime() + ms);

describe("transitions", () => {
  it("has an entry for every status and only targets settable statuses", () => {
    expect(Object.keys(TRANSITIONS).sort()).toEqual([...OUTREACH_STATUSES].sort());
    for (const targets of Object.values(TRANSITIONS)) for (const t of targets) expect(SETTABLE_STATUSES).toContain(t);
  });

  it("follows the happy path from PLAN section 9", () => {
    const path = ["test_sent", "sent", "replied", "meeting_booked", "closed"] as const;
    expect(canTransition("test_sent", "sent")).toBe(true);
    for (let i = 1; i < path.length; i++) expect(canTransition(path[i - 1], path[i])).toBe(true);
    expect(canTransition("follow_up_due", "followed_up")).toBe(true);
    expect(canTransition("followed_up", "no_response")).toBe(true);
  });

  it("lets you mark sent straight from a draft (no test send needed)", () => {
    expect(canTransition("drafted", "sent")).toBe(true);
  });

  it("refuses moves that skip sending or go backwards", () => {
    expect(canTransition("drafted", "replied")).toBe(false);
    expect(canTransition("test_sent", "meeting_booked")).toBe(false);
    expect(canTransition("replied", "sent")).toBe(false);
    expect(canTransition("meeting_booked", "replied")).toBe(false);
    expect(canTransition("sent", "sent")).toBe(false);
  });

  it("never lets you set app-owned or computed statuses", () => {
    for (const from of OUTREACH_STATUSES) {
      expect(canTransition(from, "drafted")).toBe(false);
      expect(canTransition(from, "test_sent")).toBe(false);
      expect(canTransition(from, "follow_up_due")).toBe(false);
    }
    expect(checkTransition("sent", "follow_up_due")).toMatchObject({ ok: false, reason: expect.stringContaining("computed") });
    expect(checkTransition("sent", "test_sent")).toMatchObject({ ok: false, reason: expect.stringContaining("set by the app") });
    expect(checkTransition("drafted", "replied")).toMatchObject({ ok: false, reason: expect.stringContaining("Allowed: sent, closed") });
  });

  it("names the event each move appends", () => {
    expect(checkTransition("test_sent", "sent")).toEqual({ ok: true, to: "sent", event: "marked_sent" });
    expect(checkTransition("follow_up_due", "followed_up")).toEqual({ ok: true, to: "followed_up", event: "followed_up" });
    for (const s of SETTABLE_STATUSES) expect(STATUS_EVENT[s]).toBeTruthy();
  });

  it("maps every postable status event back to the same status", () => {
    for (const [type, to] of Object.entries(POSTABLE_EVENTS)) {
      if (to) expect(STATUS_EVENT[to]).toBe(type);
    }
    expect(POSTABLE_EVENTS.note).toBeNull();
  });
});

describe("follow-up rule", () => {
  it(`shows sent as follow_up_due after ${FOLLOW_UP_DAYS} days`, () => {
    expect(effectiveStatus("sent", sentAt, after(FOLLOW_UP_DAYS * day - 1))).toBe("sent");
    expect(effectiveStatus("sent", sentAt, after(FOLLOW_UP_DAYS * day))).toBe("follow_up_due");
    expect(effectiveStatus("sent", sentAt, after(30 * day))).toBe("follow_up_due");
  });

  it("only applies to sent (a reply moves the status, so it stops the rule)", () => {
    for (const s of OUTREACH_STATUSES.filter((x) => x !== "sent")) expect(effectiveStatus(s, sentAt, after(30 * day))).toBe(s);
  });

  it("needs a sent time", () => {
    expect(effectiveStatus("sent", null, after(30 * day))).toBe("sent");
  });

  it("uses the latest marked_sent event", () => {
    const events = [
      { type: "test_sent", createdAt: after(-2 * day) },
      { type: "marked_sent", createdAt: after(0) },
      { type: "note", createdAt: after(3 * day) },
      { type: "marked_sent", createdAt: after(2 * day) },
    ];
    expect(lastSentAt(events)).toEqual(after(2 * day));
    expect(lastSentAt([{ type: "drafted", createdAt: sentAt }])).toBeNull();
    expect(followUpDueAt(sentAt)).toEqual(after(FOLLOW_UP_DAYS * day));
  });
});

describe("next steps", () => {
  it("flags dates before today on open threads only", () => {
    expect(isOverdue("2026-12-05", "2026-12-06", "sent")).toBe(true);
    expect(isOverdue("2026-12-06", "2026-12-06", "sent")).toBe(false);
    expect(isOverdue("2026-12-07", "2026-12-06", "replied")).toBe(false);
    expect(isOverdue(null, "2026-12-06", "sent")).toBe(false);
    expect(isOverdue("2026-12-01", "2026-12-06", "closed")).toBe(false);
    expect(isOverdue("2026-12-01", "2026-12-06", "no_response")).toBe(false);
  });

  it("computes today in India time", () => {
    // 20:00 UTC on 6 Dec is 01:30 IST on 7 Dec.
    expect(todayIn(new Date("2026-12-06T20:00:00Z"))).toBe("2026-12-07");
    expect(todayIn(new Date("2026-12-06T20:00:00Z"), "UTC")).toBe("2026-12-06");
  });
});

describe("countByStatus", () => {
  it("has every status, zero when empty", () => {
    const c = countByStatus([{ status: "sent" }, { status: "sent" }, { status: "follow_up_due" }]);
    expect(Object.keys(c)).toEqual([...OUTREACH_STATUSES]);
    expect(c.sent).toBe(2);
    expect(c.follow_up_due).toBe(1);
    expect(c.closed).toBe(0);
  });
});
