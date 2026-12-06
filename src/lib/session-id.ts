// Pure helpers for the anonymous session cookie. No Next.js or DB imports,
// so the proxy and unit tests can both use them.

export const SESSION_COOKIE = "proofr_sid";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180 days

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Session ids are random v4 uuids; anything else is ignored and replaced. */
export function isValidSessionId(value: string | undefined | null): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function newSessionId(): string {
  return crypto.randomUUID();
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_MAX_AGE_SECONDS,
};
