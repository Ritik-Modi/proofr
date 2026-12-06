// Every test-send guardrail from PLAN.md section 8, one block each.
import { describe, expect, it } from "vitest";
import {
  DAILY_TEST_SEND_LIMIT,
  ETHEREAL_DEFAULT_RECIPIENT,
  buildTestMessage,
  checkRateLimit,
  checkRecipient,
  readMailConfig,
  testSendStatus,
  type Blocklist,
} from "@/lib/mail";

const ME = "me@mydomain.dev";
const blocklist: Blocklist = {
  startupDomains: ["keploy.io", "https://www.superkalam.com/", "100x.bot"],
  addresses: ["aseem@superkalam.com", "Neha.Gupta@keploy.io", "hello@founder-personal.com", "founder@gmail.com"],
};

describe("guardrail 1+2: recipient only from TEST_RECIPIENT, which must be allowlisted", () => {
  it("is enabled when TEST_RECIPIENT is in ALLOWED_TEST_RECIPIENTS (case and spaces ignored)", () => {
    const c = readMailConfig({ MAIL_TRANSPORT: "ethereal", TEST_RECIPIENT: " Me@MyDomain.dev ", ALLOWED_TEST_RECIPIENTS: "other@x.dev, me@mydomain.dev" });
    expect(c).toMatchObject({ enabled: true, transport: "ethereal", recipient: ME, defaultRecipient: false });
  });

  it("is disabled when TEST_RECIPIENT is not in the allowlist, or the allowlist is empty", () => {
    expect(readMailConfig({ TEST_RECIPIENT: ME, ALLOWED_TEST_RECIPIENTS: "other@x.dev" })).toMatchObject({ enabled: false, reason: expect.stringContaining("ALLOWED_TEST_RECIPIENTS") });
    expect(readMailConfig({ TEST_RECIPIENT: ME })).toMatchObject({ enabled: false });
    expect(readMailConfig({ TEST_RECIPIENT: ME, ALLOWED_TEST_RECIPIENTS: "" })).toMatchObject({ enabled: false });
  });

  it("refuses a list or a display-name form in TEST_RECIPIENT", () => {
    expect(readMailConfig({ TEST_RECIPIENT: `${ME}, x@y.dev`, ALLOWED_TEST_RECIPIENTS: `${ME}, x@y.dev` })).toMatchObject({ enabled: false });
    expect(readMailConfig({ TEST_RECIPIENT: `Me <${ME}>`, ALLOWED_TEST_RECIPIENTS: ME })).toMatchObject({ enabled: false });
  });

  it("uses the reserved example.com default only for Ethereal with TEST_RECIPIENT unset", () => {
    expect(readMailConfig({})).toMatchObject({ enabled: true, transport: "ethereal", recipient: ETHEREAL_DEFAULT_RECIPIENT, defaultRecipient: true });
    expect(ETHEREAL_DEFAULT_RECIPIENT.endsWith("@example.com")).toBe(true);
    // Ignores the allowlist in that case: the default address is the only recipient.
    expect(readMailConfig({ ALLOWED_TEST_RECIPIENTS: "someone@else.dev" })).toMatchObject({ recipient: ETHEREAL_DEFAULT_RECIPIENT, allowed: [ETHEREAL_DEFAULT_RECIPIENT] });
  });

  it("has no default for transports that really deliver", () => {
    expect(readMailConfig({ MAIL_TRANSPORT: "gmail" })).toMatchObject({ enabled: false, reason: expect.stringContaining("TEST_RECIPIENT") });
    expect(readMailConfig({ MAIL_TRANSPORT: "mailpit" })).toMatchObject({ enabled: false });
  });

  it("needs Gmail credentials for gmail and rejects unknown transports", () => {
    expect(readMailConfig({ MAIL_TRANSPORT: "gmail", TEST_RECIPIENT: ME, ALLOWED_TEST_RECIPIENTS: ME })).toMatchObject({ enabled: false, reason: expect.stringContaining("GMAIL_USER") });
    expect(
      readMailConfig({ MAIL_TRANSPORT: "gmail", TEST_RECIPIENT: ME, ALLOWED_TEST_RECIPIENTS: ME, GMAIL_USER: "me@gmail.com", GMAIL_APP_PASSWORD: "abcd efgh ijkl mnop" }),
    ).toMatchObject({ enabled: true, gmail: { user: "me@gmail.com", pass: "abcdefghijklmnop" } });
    expect(readMailConfig({ MAIL_TRANSPORT: "sendgrid" })).toMatchObject({ enabled: false, transport: null });
  });

  it("defaults Mailpit to localhost:1025", () => {
    expect(readMailConfig({ MAIL_TRANSPORT: "mailpit", TEST_RECIPIENT: ME, ALLOWED_TEST_RECIPIENTS: ME })).toMatchObject({ enabled: true, mailpit: { host: "localhost", port: 1025 } });
  });

  it("never exposes credentials in the UI status", () => {
    const status = testSendStatus(
      readMailConfig({ MAIL_TRANSPORT: "gmail", TEST_RECIPIENT: ME, ALLOWED_TEST_RECIPIENTS: ME, GMAIL_USER: "me@gmail.com", GMAIL_APP_PASSWORD: "secretpass" }),
    );
    expect(JSON.stringify(status)).not.toContain("secretpass");
    expect(status).toEqual({ enabled: true, transport: "gmail", recipient: ME, defaultRecipient: false, reason: null });
  });
});

describe("guardrail 3: never a startup domain or a founder address", () => {
  const allowed = (to: string) => [to];

  it("allows your own address", () => {
    expect(checkRecipient(ME, allowed(ME), blocklist)).toEqual({ ok: true });
  });

  it("refuses any address at a startup domain, any case, including subdomains and www/URL forms", () => {
    for (const to of ["anyone@keploy.io", "ANYONE@KEPLOY.IO", "x@mail.keploy.io", "ceo@superkalam.com", "a@100x.bot"]) {
      expect(checkRecipient(to, allowed(to), blocklist), to).toMatchObject({ ok: false, code: "startup_domain" });
    }
  });

  it("does not treat a lookalike domain as a startup domain", () => {
    expect(checkRecipient("me@notkeploy.io", allowed("me@notkeploy.io"), blocklist)).toEqual({ ok: true });
  });

  it("refuses known founder addresses at other domains, ignoring case and +tags", () => {
    for (const to of ["hello@founder-personal.com", "HELLO@founder-personal.com", "founder+test@gmail.com"]) {
      expect(checkRecipient(to, allowed(to), blocklist), to).toMatchObject({ ok: false, code: "founder_address" });
    }
  });

  it("refuses a recipient that is not allowlisted or not a single address", () => {
    expect(checkRecipient(ME, ["other@x.dev"], blocklist)).toMatchObject({ ok: false, code: "not_allowed" });
    expect(checkRecipient("a@x.dev,b@y.dev", ["a@x.dev,b@y.dev"], blocklist)).toMatchObject({ ok: false, code: "invalid_recipient" });
    expect(checkRecipient("not-an-email", ["not-an-email"], blocklist)).toMatchObject({ ok: false, code: "invalid_recipient" });
  });
});

describe("guardrail 4: [TEST] subject and a banner naming the founder", () => {
  const draft = { subject: "Also worked at Razorpay, interested in joining SuperKalam", body: "Hi Aseem,\n\nBody." };
  const founder = { fullName: "Aseem Gupta", startupName: "SuperKalam" };

  it("prefixes the subject once", () => {
    expect(buildTestMessage(draft, founder).subject).toBe("[TEST] Also worked at Razorpay, interested in joining SuperKalam");
    expect(buildTestMessage({ ...draft, subject: "[TEST] Hello" }, founder).subject).toBe("[TEST] Hello");
  });

  it("starts the body with a banner naming the founder and startup, then the draft", () => {
    const { text } = buildTestMessage(draft, founder);
    expect(text.split("\n")[0]).toBe("[TEST] Draft written for Aseem Gupta (SuperKalam).");
    expect(text).toContain("not sent to the founder");
    expect(text.trimEnd().endsWith("Hi Aseem,\n\nBody.")).toBe(true);
  });
});

describe("guardrail 5: 20 test sends per session per day", () => {
  it("allows up to the limit and refuses after", () => {
    expect(DAILY_TEST_SEND_LIMIT).toBe(20);
    expect(checkRateLimit(0)).toEqual({ ok: true });
    expect(checkRateLimit(19)).toEqual({ ok: true });
    expect(checkRateLimit(20)).toMatchObject({ ok: false, code: "rate_limited" });
    expect(checkRateLimit(25)).toMatchObject({ ok: false, code: "rate_limited" });
  });
});
