// Read-time view of one outreach row: the status you see (with the follow-up
// rule applied), the last event, overdue flag and allowed moves. Pure.
import { allowedNext, effectiveStatus, followUpDueAt, isOverdue, lastSentAt, todayIn, type OutreachStatus, type SettableStatus } from "./status";

export type EventLike = { type: string; createdAt: Date; payload: Record<string, unknown> };

export type OutreachView = {
  status: OutreachStatus;
  sentAt: string | null;
  /** When a `sent` row becomes (or became) follow_up_due; null unless status is sent/follow_up_due. */
  followUpDueOn: string | null;
  overdue: boolean;
  lastEvent: { type: string; at: string; detail: string | null } | null;
  allowedNext: readonly SettableStatus[];
};

/** A one-line detail for an event, for the board and table. */
export function eventDetail(e: EventLike): string | null {
  const p = e.payload;
  const text = typeof p.text === "string" && p.text.trim() ? p.text.trim() : null;
  const clip = (s: string) => (s.length > 80 ? `${s.slice(0, 77)}...` : s);
  if (text) return clip(text);
  if (e.type === "test_sent" && typeof p.transport === "string") return `via ${p.transport}`;
  if (e.type === "closed" && typeof p.outcome === "string") return p.outcome === "won" ? "won" : "no fit";
  if (e.type === "next_step" && typeof p.nextStep === "string") return clip(p.nextStep);
  return null;
}

export function viewOutreach(
  row: { status: OutreachStatus; nextStepOn: string | null },
  events: EventLike[],
  now: Date,
): OutreachView {
  const sentAt = lastSentAt(events);
  const status = effectiveStatus(row.status, sentAt, now);
  const last = events.reduce<EventLike | null>((a, e) => (!a || e.createdAt >= a.createdAt ? e : a), null);
  return {
    status,
    sentAt: sentAt?.toISOString() ?? null,
    followUpDueOn: sentAt && (status === "sent" || status === "follow_up_due") ? followUpDueAt(sentAt).toISOString() : null,
    overdue: isOverdue(row.nextStepOn, todayIn(now), status),
    lastEvent: last ? { type: last.type, at: last.createdAt.toISOString(), detail: eventDetail(last) } : null,
    allowedNext: allowedNext(status),
  };
}
