// Outreach statuses, allowed moves and the follow-up rule (PLAN.md section 9).
// Pure and client-safe: no DB, no framework code.
//
//   drafted -> test_sent -> sent -> replied -> follow_up_due -> followed_up
//     -> meeting_booked -> closed (won / no fit) or no_response
//
// Who sets what:
//   - drafted, test_sent: the app (draft generated, test send to yourself).
//   - sent: you, after sending the email from your own mailbox. This tool
//     never emails a founder; "Mark sent" only records what you did outside it.
//   - follow_up_due: never stored. A `sent` row whose last `marked_sent`
//     event is FOLLOW_UP_DAYS old (and still no reply, otherwise the status
//     would be `replied`) reads as follow_up_due. Computed at read time, no cron.
//   - the rest: you, from the board, the card or a quick action.
import { OUTREACH_EVENT_TYPES, OUTREACH_STATUSES } from "@/db/schema";

export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];
export type OutreachEventType = (typeof OUTREACH_EVENT_TYPES)[number];

export const FOLLOW_UP_DAYS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Statuses you can set yourself (PATCH status or a status event). */
export const SETTABLE_STATUSES = ["sent", "replied", "followed_up", "meeting_booked", "closed", "no_response"] as const;
export type SettableStatus = (typeof SETTABLE_STATUSES)[number];

/** Statuses after which nothing is pending, so next steps are not flagged overdue. */
export const DONE_STATUSES: readonly OutreachStatus[] = ["closed", "no_response"];

const AFTER_SENT: SettableStatus[] = ["replied", "followed_up", "meeting_booked", "no_response", "closed"];

/** Allowed moves, keyed by the status as you see it (follow_up_due behaves like sent). */
export const TRANSITIONS: Record<OutreachStatus, readonly SettableStatus[]> = {
  drafted: ["sent", "closed"],
  test_sent: ["sent", "closed"],
  sent: AFTER_SENT,
  follow_up_due: AFTER_SENT,
  replied: ["followed_up", "meeting_booked", "closed"],
  followed_up: ["replied", "meeting_booked", "no_response", "closed"],
  meeting_booked: ["closed"],
  // A late reply can reopen a finished thread.
  no_response: ["replied", "followed_up", "closed"],
  closed: ["replied", "meeting_booked"],
};

export function isSettable(s: string): s is SettableStatus {
  return (SETTABLE_STATUSES as readonly string[]).includes(s);
}

export function allowedNext(from: OutreachStatus): readonly SettableStatus[] {
  return TRANSITIONS[from];
}

export function canTransition(from: OutreachStatus, to: OutreachStatus): to is SettableStatus {
  return isSettable(to) && TRANSITIONS[from].includes(to);
}

/** The event appended when the status moves to `to`. */
export const STATUS_EVENT: Record<SettableStatus, OutreachEventType> = {
  sent: "marked_sent",
  replied: "replied",
  followed_up: "followed_up",
  meeting_booked: "meeting_booked",
  closed: "closed",
  no_response: "no_response",
};

/** Event types you can post, and the status each one moves to (null = timeline only). */
export const POSTABLE_EVENTS = {
  note: null,
  marked_sent: "sent",
  replied: "replied",
  followed_up: "followed_up",
  meeting_booked: "meeting_booked",
  closed: "closed",
  no_response: "no_response",
} as const satisfies Partial<Record<OutreachEventType, SettableStatus | null>>;
export type PostableEvent = keyof typeof POSTABLE_EVENTS;

export type TransitionCheck = { ok: true; to: SettableStatus; event: OutreachEventType } | { ok: false; reason: string };

/** Validates a move from the status you see to `to`, naming the event to append. */
export function checkTransition(from: OutreachStatus, to: OutreachStatus): TransitionCheck {
  if (to === "follow_up_due") return { ok: false, reason: `follow_up_due is computed: a sent email with no reply after ${FOLLOW_UP_DAYS} days shows as due.` };
  if (to === "drafted" || to === "test_sent") return { ok: false, reason: `${to} is set by the app (draft generated, test send to yourself).` };
  if (!canTransition(from, to)) return { ok: false, reason: `Cannot move from ${from} to ${to}. Allowed: ${TRANSITIONS[from].join(", ") || "none"}.` };
  return { ok: true, to, event: STATUS_EVENT[to] };
}

/**
 * The status as you see it. `sentAt` is the time of the latest `marked_sent`
 * event. A `sent` row FOLLOW_UP_DAYS or more after that reads as follow_up_due.
 */
export function effectiveStatus(stored: OutreachStatus, sentAt: Date | null, now: Date): OutreachStatus {
  if (stored === "sent" && sentAt && now.getTime() - sentAt.getTime() >= FOLLOW_UP_DAYS * DAY_MS) return "follow_up_due";
  return stored;
}

/** When a sent email becomes due for a follow-up. */
export function followUpDueAt(sentAt: Date): Date {
  return new Date(sentAt.getTime() + FOLLOW_UP_DAYS * DAY_MS);
}

/** The latest `marked_sent` time in a list of events (any order). */
export function lastSentAt(events: { type: string; createdAt: Date }[]): Date | null {
  let at: Date | null = null;
  for (const e of events) if (e.type === "marked_sent" && (!at || e.createdAt > at)) at = e.createdAt;
  return at;
}

/** Today's date (YYYY-MM-DD) in a time zone; India by default. */
export function todayIn(now: Date, timeZone = "Asia/Kolkata"): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** A next step is overdue when its date is before today and the thread is still open. */
export function isOverdue(nextStepOn: string | null, today: string, status: OutreachStatus): boolean {
  return Boolean(nextStepOn) && nextStepOn! < today && !DONE_STATUSES.includes(status);
}

/** Counts per status, every status present (0 when empty), in pipeline order. */
export function countByStatus(items: { status: OutreachStatus }[]): Record<OutreachStatus, number> {
  const counts = Object.fromEntries(OUTREACH_STATUSES.map((s) => [s, 0])) as Record<OutreachStatus, number>;
  for (const i of items) counts[i.status]++;
  return counts;
}
