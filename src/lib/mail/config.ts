// Test-send configuration from env (PLAN.md section 8). Pure: takes an env
// object, so every case is unit tested.
//
// The recipient is never chosen per request. It is TEST_RECIPIENT, and it must
// also be listed in ALLOWED_TEST_RECIPIENTS (comma-separated), so a typo in one
// variable disables sending instead of mailing someone else.
//
// One exception, for zero-setup reviewers: with MAIL_TRANSPORT=ethereal (the
// default) and TEST_RECIPIENT unset, the recipient is ETHEREAL_DEFAULT_RECIPIENT.
// That is safe because Ethereal (ethereal.email, run by the Nodemailer team) is
// a fake SMTP service: it accepts the message, shows it on a preview page and
// never delivers it to any inbox. The address is also on example.com, a domain
// reserved by RFC 2606 that cannot receive mail, so even a misrouted message
// could reach nobody. Mailpit and Gmail have no such default: Gmail really
// delivers, so it always needs an explicit, allowlisted TEST_RECIPIENT.
import { normalizeAddress, isValidAddress } from "./address";

export const MAIL_TRANSPORTS = ["ethereal", "mailpit", "gmail"] as const;
export type MailTransportKind = (typeof MAIL_TRANSPORTS)[number];

export const ETHEREAL_DEFAULT_RECIPIENT = "test-recipient@example.com";

/**
 * Env vars read here: MAIL_TRANSPORT, TEST_RECIPIENT, ALLOWED_TEST_RECIPIENTS,
 * GMAIL_USER, GMAIL_APP_PASSWORD, MAILPIT_HOST, MAILPIT_PORT. `process.env` fits.
 */
export type MailEnv = Readonly<Record<string, string | undefined>>;

export type MailConfig =
  | {
      enabled: true;
      transport: MailTransportKind;
      recipient: string;
      /** True when the Ethereal default recipient is used (TEST_RECIPIENT unset). */
      defaultRecipient: boolean;
      allowed: string[];
      gmail?: { user: string; pass: string };
      mailpit?: { host: string; port: number };
    }
  | { enabled: false; transport: MailTransportKind | null; recipient: string | null; reason: string };

const list = (v: string | undefined) =>
  (v ?? "")
    .split(",")
    .map((s) => normalizeAddress(s))
    .filter(Boolean);

export function readMailConfig(env: MailEnv): MailConfig {
  const rawTransport = (env.MAIL_TRANSPORT ?? "").trim().toLowerCase() || "ethereal";
  if (!(MAIL_TRANSPORTS as readonly string[]).includes(rawTransport)) {
    return { enabled: false, transport: null, recipient: null, reason: `MAIL_TRANSPORT "${rawTransport}" is not one of ${MAIL_TRANSPORTS.join(", ")}.` };
  }
  const transport = rawTransport as MailTransportKind;
  const configured = normalizeAddress(env.TEST_RECIPIENT ?? "");
  const allowed = list(env.ALLOWED_TEST_RECIPIENTS);
  const off = (reason: string, recipient: string | null = configured || null): MailConfig => ({ enabled: false, transport, recipient, reason });

  let recipient = configured;
  let defaultRecipient = false;
  if (!recipient) {
    if (transport !== "ethereal") return off(`Test send disabled: set TEST_RECIPIENT (your own address) and list it in ALLOWED_TEST_RECIPIENTS to use ${transport}.`);
    recipient = ETHEREAL_DEFAULT_RECIPIENT;
    defaultRecipient = true;
  } else {
    if (!isValidAddress(recipient) || /[,;\s]/.test(env.TEST_RECIPIENT!.trim())) {
      return off("Test send disabled: TEST_RECIPIENT must be one email address.");
    }
    if (!allowed.includes(recipient)) {
      return off("Test send disabled: TEST_RECIPIENT is not listed in ALLOWED_TEST_RECIPIENTS.");
    }
  }

  const base = { enabled: true as const, transport, recipient, defaultRecipient, allowed: defaultRecipient ? [ETHEREAL_DEFAULT_RECIPIENT] : allowed };
  if (transport === "gmail") {
    const user = (env.GMAIL_USER ?? "").trim();
    const pass = (env.GMAIL_APP_PASSWORD ?? "").replace(/\s+/g, "");
    if (!user || !pass) return off("Test send disabled: MAIL_TRANSPORT=gmail needs GMAIL_USER and GMAIL_APP_PASSWORD.");
    return { ...base, gmail: { user, pass } };
  }
  if (transport === "mailpit") {
    const port = Number(env.MAILPIT_PORT || 1025);
    return { ...base, mailpit: { host: env.MAILPIT_HOST?.trim() || "localhost", port: Number.isInteger(port) && port > 0 ? port : 1025 } };
  }
  return base;
}

/** What the UI shows: never includes credentials. */
export type TestSendStatus = {
  enabled: boolean;
  transport: MailTransportKind | null;
  recipient: string | null;
  defaultRecipient: boolean;
  reason: string | null;
};

export function testSendStatus(config: MailConfig): TestSendStatus {
  return config.enabled
    ? { enabled: true, transport: config.transport, recipient: config.recipient, defaultRecipient: config.defaultRecipient, reason: null }
    : { enabled: false, transport: config.transport, recipient: config.recipient, defaultRecipient: false, reason: config.reason };
}
