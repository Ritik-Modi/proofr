// sendTestEmail end to end with fake I/O: the transport is reached only when
// every guardrail passes, the message always goes to TEST_RECIPIENT alone,
// and a successful send is recorded.
import { describe, expect, it, vi } from "vitest";
import { sendTestEmail, TestSendError, type Blocklist, type SendDeps } from "@/lib/mail";

const ME = "me@mydomain.dev";
const DRAFT = { id: "d1", subject: "Interested in joining Keploy", body: "Hi Neha,\n\nBody.", person: { fullName: "Neha Gupta" }, startup: { name: "Keploy" } };
const BLOCKLIST: Blocklist = { startupDomains: ["keploy.io"], addresses: ["neha@keploy.io", "founder@gmail.com"] };

function deps(over: Partial<SendDeps> = {}) {
  const send = vi.fn(async () => ({ messageId: "<m1@ethereal>", previewUrl: "https://ethereal.email/message/abc" }));
  const recordSend = vi.fn(async () => {});
  const d: SendDeps = {
    env: { MAIL_TRANSPORT: "ethereal", TEST_RECIPIENT: ME, ALLOWED_TEST_RECIPIENTS: ME },
    loadDraft: async (_p, id) => (id === "d1" ? DRAFT : null),
    loadBlocklist: async () => BLOCKLIST,
    countSentInLast24h: async () => 0,
    recordSend,
    createSender: (config) => ({ kind: config.transport, send }),
    ...over,
  };
  return { d, send, recordSend };
}

async function refusal(p: Promise<unknown>) {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(TestSendError);
  return err as TestSendError;
}

describe("sendTestEmail", () => {
  it("has no recipient parameter", () => {
    // (draftId, ctx, deps): the recipient can only come from config.
    expect(sendTestEmail.length).toBe(3);
  });

  it("sends one [TEST] message to TEST_RECIPIENT only, with the founder banner, and records it", async () => {
    const { d, send, recordSend } = deps();
    const result = await sendTestEmail("d1", { profileId: "p1" }, d);
    expect(send).toHaveBeenCalledTimes(1);
    const [message] = send.mock.calls[0] as unknown as [Record<string, string>];
    expect(Object.keys(message).sort()).toEqual(["subject", "text", "to"]);
    expect(message.to).toBe(ME);
    expect(message.subject).toBe("[TEST] Interested in joining Keploy");
    expect(message.text.startsWith("[TEST] Draft written for Neha Gupta (Keploy).")).toBe(true);
    expect(result).toMatchObject({ transport: "ethereal", recipient: ME, messageId: "<m1@ethereal>", previewUrl: "https://ethereal.email/message/abc", sentToday: 1, limit: 20 });
    expect(recordSend).toHaveBeenCalledWith(
      expect.objectContaining({ profileId: "p1", draftId: "d1", transport: "ethereal", messageId: "<m1@ethereal>", previewUrl: "https://ethereal.email/message/abc", recipient: ME }),
    );
  });

  it("uses the Ethereal default recipient when TEST_RECIPIENT is unset", async () => {
    const { d, send } = deps({ env: {} });
    await sendTestEmail("d1", { profileId: "p1" }, d);
    expect((send.mock.calls[0] as unknown as [{ to: string }])[0].to).toBe("test-recipient@example.com");
  });

  const refusals: [string, Partial<SendDeps>, string, number][] = [
    ["test send disabled (not allowlisted)", { env: { TEST_RECIPIENT: ME, ALLOWED_TEST_RECIPIENTS: "x@y.dev" } }, "disabled", 503],
    ["gmail without TEST_RECIPIENT", { env: { MAIL_TRANSPORT: "gmail" } }, "disabled", 503],
    ["a recipient at a startup domain", { env: { TEST_RECIPIENT: "me@keploy.io", ALLOWED_TEST_RECIPIENTS: "me@keploy.io" } }, "startup_domain", 403],
    ["a recipient at a startup subdomain", { env: { TEST_RECIPIENT: "me@eu.keploy.io", ALLOWED_TEST_RECIPIENTS: "me@eu.keploy.io" } }, "startup_domain", 403],
    ["a known founder address", { env: { TEST_RECIPIENT: "founder@gmail.com", ALLOWED_TEST_RECIPIENTS: "founder@gmail.com" } }, "founder_address", 403],
    ["a +tagged founder address", { env: { TEST_RECIPIENT: "founder+x@gmail.com", ALLOWED_TEST_RECIPIENTS: "founder+x@gmail.com" } }, "founder_address", 403],
    ["the 21st send of the day", { countSentInLast24h: async () => 20 }, "rate_limited", 429],
    ["an unknown or other session's draft", { loadDraft: async () => null }, "not_found", 404],
  ];

  for (const [name, over, code, status] of refusals) {
    it(`refuses ${name} without touching the transport or recording`, async () => {
      const { d, send, recordSend } = deps(over);
      const err = await refusal(sendTestEmail("d1", { profileId: "p1" }, d));
      expect(err.code).toBe(code);
      expect(err.status).toBe(status);
      expect(send).not.toHaveBeenCalled();
      expect(recordSend).not.toHaveBeenCalled();
    });
  }

  it("checks the blocklist on every send, not once", async () => {
    let addresses: string[] = [];
    const { d, send } = deps({ loadBlocklist: async () => ({ startupDomains: [], addresses }) });
    await sendTestEmail("d1", { profileId: "p1" }, d);
    addresses = [ME];
    const err = await refusal(sendTestEmail("d1", { profileId: "p1" }, d));
    expect(err.code).toBe("founder_address");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("reports a transport failure and records nothing", async () => {
    const recordSend = vi.fn(async () => {});
    const { d } = deps({
      recordSend,
      createSender: (c) => ({
        kind: c.transport,
        send: async () => {
          throw new Error("ECONNREFUSED");
        },
      }),
    });
    const err = await refusal(sendTestEmail("d1", { profileId: "p1" }, d));
    expect(err.code).toBe("transport_failed");
    expect(err.status).toBe(502);
    expect(recordSend).not.toHaveBeenCalled();
  });
});
