// Confidence score 0 to 100 and bands (PLAN.md section 6, step 6). Every
// rule that fires adds one line of evidence, so the UI can show why.
//
// | Signal                                              | Points            |
// | Published by the person/company                     | set to 90         |
// | Pattern prior (first@ 30, first.last@ 25, ...)      | +5 to 30          |
// | Pattern corroborated by a published address         | +40               |
// | MX present                                          | +10 (no MX: 0)    |
// | SMTP deliverable on a non-catch-all domain          | +30               |
// | Catch-all domain                                    | cap at 60         |
// | SMTP undeliverable                                  | set to 0          |
import type { MxProvider } from "./mx";
import { PATTERNS, type PatternId } from "./patterns";

export const POINTS = {
  published: 90,
  corroborated: 40,
  mx: 10,
  deliverable: 30,
  catchAllCap: 60,
} as const;

export const SMTP_RESULT_IDS = ["not_checked", "deliverable", "undeliverable", "catch_all", "unknown"] as const;
export type SmtpResult = (typeof SMTP_RESULT_IDS)[number];

export const BANDS = ["likely", "possible", "guess", "no_mx"] as const;
export type Band = (typeof BANDS)[number];

export const BAND_LABEL: Record<Band, string> = {
  likely: "Likely",
  possible: "Possible",
  guess: "Guess",
  no_mx: "No MX",
};

export type ScoreInput = {
  /** The person's own address, published on a page we read. */
  published?: boolean;
  pattern?: PatternId | null;
  /** Prior for this candidate (defaults to the pattern's prior). */
  prior?: number;
  /** The domain's format, inferred from a published address, equals this pattern. */
  corroborated?: boolean;
  /** true = MX present, false = no MX, null/undefined = not known. */
  mxOk?: boolean | null;
  mxProvider?: MxProvider | null;
  smtp?: SmtpResult;
};

export type Score = { confidence: number; evidence: string[] };

const PROVIDER_NAME: Record<MxProvider, string> = {
  google: "Google Workspace",
  microsoft: "Microsoft 365",
  zoho: "Zoho Mail",
  other: "another provider",
  none: "none",
};

export function scoreCandidate(c: ScoreInput): Score {
  const evidence: string[] = [];
  let score = 0;

  if (c.published) {
    score = POINTS.published;
    evidence.push(`Published on a page we read: ${POINTS.published}`);
  } else if (c.pattern) {
    const prior = c.prior ?? PATTERNS.find((p) => p.id === c.pattern)!.prior;
    score += prior;
    evidence.push(`Pattern ${c.pattern}@ prior: +${prior}`);
    if (c.corroborated) {
      score += POINTS.corroborated;
      evidence.push(`Same format as a published address on this domain: +${POINTS.corroborated}`);
    }
  }

  if (c.mxOk === true) {
    if (!c.published) score += POINTS.mx;
    evidence.push(`MX found (${PROVIDER_NAME[c.mxProvider ?? "other"]})${c.published ? "" : `: +${POINTS.mx}`}`);
  } else if (c.mxOk === false) {
    evidence.push("No MX record: the domain can't receive mail, score 0");
    return { confidence: 0, evidence };
  } else {
    evidence.push("MX lookup failed: no MX points");
  }

  switch (c.smtp ?? "not_checked") {
    case "deliverable":
      score += POINTS.deliverable;
      evidence.push(`SMTP check accepted this address on a non-catch-all domain: +${POINTS.deliverable}`);
      break;
    case "catch_all":
      score = Math.min(score, POINTS.catchAllCap);
      evidence.push(`Catch-all domain (accepts any address): capped at ${POINTS.catchAllCap}`);
      break;
    case "undeliverable":
      evidence.push("SMTP check rejected this address: score 0");
      return { confidence: 0, evidence };
    case "unknown":
      evidence.push("SMTP check gave no clear answer: no change");
      break;
    case "not_checked":
      evidence.push("Not SMTP-checked (we never probe founder mail servers)");
      break;
  }
  return { confidence: Math.max(0, Math.min(100, score)), evidence };
}

/** 80+ likely, 50 to 79 possible, below 50 guess; no MX is its own band. */
export function bandOf(confidence: number, mxProvider?: MxProvider | null): Band {
  if (mxProvider === "none") return "no_mx";
  if (confidence >= 80) return "likely";
  if (confidence >= 50) return "possible";
  return "guess";
}
