// Display names for outreach statuses and timeline events. Client-safe.
import type { OutreachEventType, OutreachStatus } from "./status";

export const STATUS_LABEL: Record<OutreachStatus, string> = {
  drafted: "Drafted",
  test_sent: "Test sent",
  sent: "Sent",
  replied: "Replied",
  follow_up_due: "Follow-up due",
  followed_up: "Followed up",
  meeting_booked: "Meeting booked",
  closed: "Closed",
  no_response: "No response",
};

export const STATUS_HINT: Record<OutreachStatus, string> = {
  drafted: "Draft written, not sent anywhere yet.",
  test_sent: "A test copy went to you (never to the founder).",
  sent: "You sent it from your own mailbox and marked it here.",
  replied: "The founder replied.",
  follow_up_due: "Sent 5+ days ago with no reply. Time for a short follow-up.",
  followed_up: "You followed up from your own mailbox.",
  meeting_booked: "A call or meeting is booked.",
  closed: "Finished: won or no fit.",
  no_response: "No reply after following up.",
};

export const EVENT_LABEL: Record<OutreachEventType, string> = {
  drafted: "Draft written",
  edited: "Draft edited",
  test_sent: "Test sent to you",
  marked_sent: "Marked sent (from your mailbox)",
  replied: "Reply logged",
  followed_up: "Follow-up logged",
  meeting_booked: "Meeting booked",
  closed: "Closed",
  no_response: "Marked no response",
  note: "Note",
  next_step: "Next step set",
};
