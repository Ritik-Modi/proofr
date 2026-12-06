// Nodemailer transport factory (PLAN.md D7). One `send` function per
// transport kind; the guardrails in send.ts run before it is called, and the
// message it receives already has the recipient fixed from config.
import nodemailer, { type TestAccount } from "nodemailer";
import type { MailConfig } from "./config";

export type OutgoingMessage = { to: string; subject: string; text: string };
export type SendResult = { messageId: string; previewUrl: string | null };
export type MailSender = { kind: MailConfig["transport"]; send: (message: OutgoingMessage) => Promise<SendResult> };

type EnabledConfig = Extract<MailConfig, { enabled: true }>;

// One Ethereal account per server process: createTestAccount() is a network
// call to api.nodemailer.com, so it is made once and reused.
let etherealAccount: Promise<TestAccount> | null = null;
function getEtherealAccount(): Promise<TestAccount> {
  etherealAccount ??= nodemailer.createTestAccount().catch((err: unknown) => {
    etherealAccount = null;
    throw err;
  });
  return etherealAccount;
}

export function createMailSender(config: EnabledConfig): MailSender {
  switch (config.transport) {
    case "ethereal":
      return {
        kind: "ethereal",
        async send(message) {
          const account = await getEtherealAccount();
          const transporter = nodemailer.createTransport({
            host: account.smtp.host,
            port: account.smtp.port,
            secure: account.smtp.secure,
            auth: { user: account.user, pass: account.pass },
          });
          const info = await transporter.sendMail({ from: `Common Ground test <${account.user}>`, ...message });
          return { messageId: info.messageId, previewUrl: nodemailer.getTestMessageUrl(info) || null };
        },
      };
    case "mailpit": {
      const { host, port } = config.mailpit!;
      return {
        kind: "mailpit",
        async send(message) {
          const transporter = nodemailer.createTransport({ host, port, secure: false });
          const info = await transporter.sendMail({ from: "Common Ground test <test@proofr.local>", ...message });
          // Mailpit's web UI is on 8025 next to its SMTP port 1025.
          return { messageId: info.messageId, previewUrl: `http://${host}:8025` };
        },
      };
    }
    case "gmail": {
      const { user, pass } = config.gmail!;
      return {
        kind: "gmail",
        async send(message) {
          const transporter = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
          const info = await transporter.sendMail({ from: user, ...message });
          return { messageId: info.messageId, previewUrl: null };
        },
      };
    }
  }
}
