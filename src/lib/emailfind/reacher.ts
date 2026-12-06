// Optional SMTP RCPT check through a self-hosted Reacher backend
// (check-if-email-exists, `docker run reacherhq/backend`), PLAN.md section 6
// step 5. Reacher connects to the MX and does MAIL FROM / RCPT TO without
// sending DATA.
//
// Safety: this adapter is off unless REACHER_URL is set, and it refuses any
// domain not listed in REACHER_ALLOWED_DOMAINS (your own domain). `pnpm
// emails:find` never calls it, so founder mail servers are never contacted.
import { randomBytes } from "node:crypto";
import { splitAddress } from "./corroborate";
import type { SmtpResult } from "./score";

export type ReacherConfig = { url: string; allowedDomains: string[]; secret?: string };

/** Null (adapter off) unless REACHER_URL is set. */
export function readReacherConfig(env: Record<string, string | undefined> = process.env): ReacherConfig | null {
  const url = env.REACHER_URL?.trim();
  if (!url) return null;
  const allowedDomains = (env.REACHER_ALLOWED_DOMAINS ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  return { url: url.replace(/\/+$/, ""), allowedDomains, secret: env.REACHER_SECRET?.trim() || undefined };
}

/** The parts of Reacher's /v0/check_email response we read. */
export type ReacherResponse = {
  input?: string;
  is_reachable?: "safe" | "risky" | "invalid" | "unknown";
  smtp?: { can_connect_smtp?: boolean; is_catch_all?: boolean; is_deliverable?: boolean; is_disabled?: boolean };
};

/** Reacher's verdict as one of our smtp_result values. */
export function mapReacher(r: ReacherResponse): Exclude<SmtpResult, "not_checked"> {
  if (r.smtp?.is_catch_all) return "catch_all";
  switch (r.is_reachable) {
    case "safe":
      return "deliverable";
    case "invalid":
      return "undeliverable";
    default:
      return "unknown";
  }
}

export class ReacherRefused extends Error {}

type Fetch = typeof fetch;

export function createReacherClient(config: ReacherConfig, deps: { fetch?: Fetch } = {}) {
  const doFetch = deps.fetch ?? fetch;

  async function check(address: string): Promise<{ result: Exclude<SmtpResult, "not_checked">; raw: ReacherResponse }> {
    const parts = splitAddress(address);
    if (!parts) throw new ReacherRefused(`Not an address: ${address}`);
    if (!config.allowedDomains.includes(parts.domain)) {
      throw new ReacherRefused(`Refused: ${parts.domain} is not in REACHER_ALLOWED_DOMAINS. Only probe domains you own.`);
    }
    const res = await doFetch(`${config.url}/v0/check_email`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(config.secret ? { "x-reacher-secret": config.secret } : {}) },
      body: JSON.stringify({ to_email: address }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) return { result: "unknown", raw: {} };
    const raw = (await res.json()) as ReacherResponse;
    return { result: mapReacher(raw), raw };
  }

  /**
   * Catch-all check first: probe a random address on the domain. If it is
   * accepted, the domain accepts everything and the real candidates are all
   * `catch_all` without probing them. Otherwise each candidate is probed.
   */
  async function checkDomain(
    domain: string,
    addresses: string[],
    opts: { random?: () => string } = {},
  ): Promise<{ catchAll: boolean | null; probe: string; results: Map<string, Exclude<SmtpResult, "not_checked">> }> {
    const random = opts.random ?? (() => `x${randomBytes(6).toString("hex")}`);
    const probe = `${random()}@${domain}`;
    const results = new Map<string, Exclude<SmtpResult, "not_checked">>();
    const first = await check(probe);
    if (first.result === "catch_all" || first.result === "deliverable") {
      for (const a of addresses) results.set(a, "catch_all");
      return { catchAll: true, probe, results };
    }
    for (const a of addresses) results.set(a, (await check(a)).result);
    return { catchAll: first.result === "undeliverable" ? false : null, probe, results };
  }

  return { check, checkDomain };
}
