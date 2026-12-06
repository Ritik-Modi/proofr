// Summary numbers for /data and docs/NOTES.md, from stored candidate rows.
import { MX_PROVIDER_IDS, type MxProvider } from "./mx";
import { BANDS, bandOf, type Band, type SmtpResult } from "./score";

export type CandidateRow = {
  personId: string;
  domain: string;
  confidence: number;
  mxProvider: MxProvider | null;
  smtpResult: SmtpResult;
};

export type EmailStats = {
  candidates: number;
  founders: number;
  domains: number;
  domainsWithMx: number;
  /** Domains per provider (null = lookup failed). */
  providers: Record<MxProvider | "unknown", number>;
  /** Each founder counted once, by their best candidate. */
  foundersByBand: Record<Band, number>;
  candidatesByBand: Record<Band, number>;
  /** Candidates never SMTP-checked, so catch-all status is unknown. */
  notProbed: number;
};

const zero = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;

export function emailStats(rows: CandidateRow[]): EmailStats {
  const providers = zero([...MX_PROVIDER_IDS, "unknown"] as const);
  const domainProvider = new Map<string, MxProvider | null>();
  const best = new Map<string, Band>();
  const candidatesByBand = zero(BANDS);
  let notProbed = 0;
  for (const r of rows) {
    domainProvider.set(r.domain, r.mxProvider);
    const band = bandOf(r.confidence, r.mxProvider);
    candidatesByBand[band]++;
    const prev = best.get(r.personId);
    if (!prev || BANDS.indexOf(band) < BANDS.indexOf(prev)) best.set(r.personId, band);
    if (r.smtpResult === "not_checked") notProbed++;
  }
  for (const p of domainProvider.values()) providers[p ?? "unknown"]++;
  const foundersByBand = zero(BANDS);
  for (const b of best.values()) foundersByBand[b]++;
  return {
    candidates: rows.length,
    founders: best.size,
    domains: domainProvider.size,
    domainsWithMx: [...domainProvider.values()].filter((p) => p && p !== "none").length,
    providers,
    foundersByBand,
    candidatesByBand,
    notProbed,
  };
}
