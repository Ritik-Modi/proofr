// MX lookup and mail-provider classification (PLAN.md section 6, step 4).
// DNS only: this never connects to a mail server. The resolver is injectable
// so tests don't touch the network.
import { resolveMx as dnsResolveMx } from "node:dns/promises";

export const MX_PROVIDER_IDS = ["google", "microsoft", "zoho", "other", "none"] as const;
export type MxProvider = (typeof MX_PROVIDER_IDS)[number];

export type MxRecord = { exchange: string; priority: number };
export type MxResolver = (domain: string) => Promise<MxRecord[]>;

export type MxResult = {
  domain: string;
  /** true = has MX, false = no MX (definitive), null = lookup failed (timeout, SERVFAIL). */
  ok: boolean | null;
  provider: MxProvider | null;
  /** MX hosts, lowest priority value first. */
  hosts: string[];
  error?: string;
};

const PROVIDER_SUFFIXES: [Exclude<MxProvider, "other" | "none">, string[]][] = [
  ["google", ["google.com", "googlemail.com", "smtp.goog"]],
  ["microsoft", ["mail.protection.outlook.com", "outlook.com", "office365.us", "hotmail.com"]],
  ["zoho", ["zoho.com", "zoho.in", "zoho.eu", "zoho.com.au", "zoho.jp", "zohomail.com", "zohomail.in", "zohomail.eu"]],
];

const endsWith = (host: string, suffix: string) => host === suffix || host.endsWith(`.${suffix}`);

/** Provider of one MX host name. */
export function classifyHost(host: string): Exclude<MxProvider, "none"> {
  const h = host.toLowerCase().replace(/\.$/, "");
  for (const [provider, suffixes] of PROVIDER_SUFFIXES) if (suffixes.some((s) => endsWith(h, s))) return provider;
  return "other";
}

/** Provider of a domain, from its MX hosts: the most-preferred host decides. */
export function classifyMx(records: MxRecord[]): MxProvider {
  const hosts = sortHosts(records);
  return hosts.length ? classifyHost(hosts[0]) : "none";
}

function sortHosts(records: MxRecord[]): string[] {
  return [...records]
    .sort((a, b) => a.priority - b.priority || a.exchange.localeCompare(b.exchange))
    .map((r) => r.exchange.toLowerCase().replace(/\.$/, ""))
    // RFC 7505 "null MX" (a single "." record) means the domain takes no mail.
    .filter((h) => h.length > 0);
}

// Answers that mean "this domain has no MX" rather than "the lookup failed".
const NO_MX_CODES = new Set(["ENODATA", "ENOTFOUND", "NXDOMAIN"]);

export async function lookupMx(domain: string, resolve: MxResolver = dnsResolveMx): Promise<MxResult> {
  const d = domain.trim().toLowerCase().replace(/^www\./, "");
  try {
    const hosts = sortHosts(await resolve(d));
    if (!hosts.length) return { domain: d, ok: false, provider: "none", hosts: [] };
    return { domain: d, ok: true, provider: classifyHost(hosts[0]), hosts };
  } catch (err) {
    const code = (err as { code?: string }).code ?? "";
    if (NO_MX_CODES.has(code)) return { domain: d, ok: false, provider: "none", hosts: [], error: code };
    return { domain: d, ok: null, provider: null, hosts: [], error: code || String(err) };
  }
}

/**
 * Looks up each domain once, in order, waiting `delayMs` between lookups so
 * we stay gentle on resolvers. Results are cached by domain in `cache`.
 */
export async function lookupMxAll(
  domains: string[],
  opts: { resolve?: MxResolver; delayMs?: number; cache?: Map<string, MxResult>; sleep?: (ms: number) => Promise<void> } = {},
): Promise<Map<string, MxResult>> {
  const cache = opts.cache ?? new Map<string, MxResult>();
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let first = true;
  for (const raw of domains) {
    const d = raw.trim().toLowerCase().replace(/^www\./, "");
    if (cache.has(d)) continue;
    if (!first && opts.delayMs) await sleep(opts.delayMs);
    first = false;
    cache.set(d, await lookupMx(d, opts.resolve));
  }
  return cache;
}
