// The test-send guardrails (PLAN.md section 8). Pure functions; send.ts runs
// them in order before any transport is touched:
//   1. the recipient comes from config only (sendTestEmail has no `to`),
//   2. config must be enabled: TEST_RECIPIENT set and in ALLOWED_TEST_RECIPIENTS,
//   3. the recipient must not be at any startup's domain (or a subdomain of
//      one) and must not equal any known founder address (email_candidates,
//      public_email, generic_email), +tags ignored,
//   4. the message gets a [TEST] subject and a banner naming the founder,
//   5. at most 20 test sends per session per rolling 24 hours.
import { bareDomain, domainOf, isValidAddress, normalizeAddress, withoutPlusTag } from "./address";

export const DAILY_TEST_SEND_LIMIT = 20;
export const TEST_SUBJECT_PREFIX = "[TEST]";

export type Blocklist = {
  /** startups.domain for every startup (and website hosts). */
  startupDomains: string[];
  /** email_candidates.address, people.public_email, startups.generic_email. */
  addresses: string[];
};

export type GuardCode = "invalid_recipient" | "not_allowed" | "startup_domain" | "founder_address" | "rate_limited";
export type GuardResult = { ok: true } | { ok: false; code: GuardCode; reason: string };

/** Guardrail 2 and 3: is this recipient safe to send a test to? */
export function checkRecipient(recipient: string, allowed: string[], blocklist: Blocklist): GuardResult {
  const to = normalizeAddress(recipient);
  if (!isValidAddress(to)) return { ok: false, code: "invalid_recipient", reason: "The test recipient is not a single valid address." };
  if (!allowed.map(normalizeAddress).includes(to)) {
    return { ok: false, code: "not_allowed", reason: "The test recipient is not in ALLOWED_TEST_RECIPIENTS." };
  }
  const domain = domainOf(to);
  const hit = blocklist.startupDomains
    .map(bareDomain)
    .filter(Boolean)
    .find((d) => domain === d || domain.endsWith(`.${d}`));
  if (hit) {
    return { ok: false, code: "startup_domain", reason: `Refused: the test recipient is at ${hit}, a startup domain in the database. Test sends go to you, never to a founder.` };
  }
  const bare = withoutPlusTag(to);
  if (blocklist.addresses.some((a) => a && (normalizeAddress(a) === to || withoutPlusTag(a) === bare))) {
    return { ok: false, code: "founder_address", reason: "Refused: the test recipient matches a founder address in the database." };
  }
  return { ok: true };
}

/** Guardrail 5. `sentInLast24h` counts this session's test_sent events. */
export function checkRateLimit(sentInLast24h: number, limit = DAILY_TEST_SEND_LIMIT): GuardResult {
  return sentInLast24h >= limit
    ? { ok: false, code: "rate_limited", reason: `Limit reached: ${limit} test sends per day. Try again tomorrow.` }
    : { ok: true };
}

/** Guardrail 4: [TEST] prefix (once) and a banner naming the founder the draft was written for. */
export function buildTestMessage(draft: { subject: string; body: string }, founder: { fullName: string; startupName: string }) {
  const subject = draft.subject.trim().startsWith(TEST_SUBJECT_PREFIX) ? draft.subject.trim() : `${TEST_SUBJECT_PREFIX} ${draft.subject.trim()}`;
  const banner = [
    `${TEST_SUBJECT_PREFIX} Draft written for ${founder.fullName} (${founder.startupName}).`,
    "This is a test send to you only. It was not sent to the founder.",
    "----------------------------------------",
  ].join("\n");
  return { subject, text: `${banner}\n\n${draft.body.trim()}\n` };
}
