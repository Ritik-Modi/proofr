// Test send to yourself only (PLAN.md section 8). config.ts reads env,
// guard.ts holds the guardrails, transport.ts the Nodemailer transports and
// send.ts the one send function. The database side is in src/lib/drafts/store.ts.
export { ETHEREAL_DEFAULT_RECIPIENT, MAIL_TRANSPORTS, readMailConfig, testSendStatus, type MailConfig, type MailEnv, type MailTransportKind, type TestSendStatus } from "./config";
export { DAILY_TEST_SEND_LIMIT, TEST_SUBJECT_PREFIX, buildTestMessage, checkRateLimit, checkRecipient, type Blocklist, type GuardResult } from "./guard";
export { sendTestEmail, TestSendError, type DraftForSend, type RecordedSend, type SendDeps, type TestSendResult } from "./send";
export { bareDomain, domainOf, isValidAddress, normalizeAddress, withoutPlusTag } from "./address";
