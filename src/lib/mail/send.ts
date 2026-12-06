// sendTestEmail(draftId): the only way a message leaves the app. It takes a
// draft id and the session's profile id, never a recipient. The recipient
// comes from config, every guardrail in guard.ts runs first, and the send is
// recorded as a `test_sent` outreach event. All I/O is injected (`deps`), so
// the tests can prove that a failed guardrail never reaches the transport.
import { readMailConfig, type MailConfig, type MailEnv, type MailTransportKind } from "./config";
import { buildTestMessage, checkRateLimit, checkRecipient, DAILY_TEST_SEND_LIMIT, type Blocklist, type GuardCode } from "./guard";
import { createMailSender, type MailSender, type OutgoingMessage } from "./transport";

export type DraftForSend = {
  id: string;
  subject: string;
  body: string;
  person: { fullName: string };
  startup: { name: string };
};

export type RecordedSend = {
  profileId: string;
  draftId: string;
  transport: MailTransportKind;
  messageId: string;
  previewUrl: string | null;
  recipient: string;
  subject: string;
};

export type SendDeps = {
  env: MailEnv;
  loadDraft: (profileId: string, draftId: string) => Promise<DraftForSend | null>;
  loadBlocklist: () => Promise<Blocklist>;
  countSentInLast24h: (profileId: string) => Promise<number>;
  recordSend: (send: RecordedSend) => Promise<void>;
  createSender?: (config: Extract<MailConfig, { enabled: true }>) => MailSender;
};

export type TestSendErrorCode = GuardCode | "disabled" | "not_found" | "transport_failed";

export class TestSendError extends Error {
  constructor(
    readonly code: TestSendErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "TestSendError";
  }

  /** HTTP status for the route handler. */
  get status(): number {
    switch (this.code) {
      case "not_found":
        return 404;
      case "rate_limited":
        return 429;
      case "disabled":
        return 503;
      case "transport_failed":
        return 502;
      default:
        return 403;
    }
  }
}

export type TestSendResult = {
  transport: MailTransportKind;
  recipient: string;
  messageId: string;
  previewUrl: string | null;
  subject: string;
  sentToday: number;
  limit: number;
};

export async function sendTestEmail(draftId: string, ctx: { profileId: string }, deps: SendDeps): Promise<TestSendResult> {
  // 1 + 2: recipient and allowlist from config only.
  const config = readMailConfig(deps.env);
  if (!config.enabled) throw new TestSendError("disabled", config.reason);

  const draft = await deps.loadDraft(ctx.profileId, draftId);
  if (!draft) throw new TestSendError("not_found", "No such draft.");

  // 3: never a startup domain or a known founder address.
  const recipientCheck = checkRecipient(config.recipient, config.allowed, await deps.loadBlocklist());
  if (!recipientCheck.ok) throw new TestSendError(recipientCheck.code, recipientCheck.reason);

  // 5: per-session daily limit.
  const sent = await deps.countSentInLast24h(ctx.profileId);
  const rate = checkRateLimit(sent);
  if (!rate.ok) throw new TestSendError(rate.code, rate.reason);

  // 4: [TEST] subject and founder banner. One recipient, no cc/bcc.
  const { subject, text } = buildTestMessage(draft, { fullName: draft.person.fullName, startupName: draft.startup.name });
  const message: OutgoingMessage = { to: config.recipient, subject, text };

  let result;
  try {
    result = await (deps.createSender ?? createMailSender)(config).send(message);
  } catch (err) {
    throw new TestSendError("transport_failed", `The ${config.transport} transport failed: ${err instanceof Error ? err.message : "unknown error"}`);
  }

  await deps.recordSend({ profileId: ctx.profileId, draftId, transport: config.transport, recipient: config.recipient, subject, ...result });
  return { transport: config.transport, recipient: config.recipient, subject, ...result, sentToday: sent + 1, limit: DAILY_TEST_SEND_LIMIT };
}
