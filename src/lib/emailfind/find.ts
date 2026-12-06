// The waterfall for one founder (PLAN.md section 6): published address first;
// otherwise name patterns, corroborated by the domain's format when a
// published address reveals it, then MX. Pure: MX results and published
// addresses are passed in.
import { isGenericAddress, splitAddress, type DomainFormat } from "./corroborate";
import type { MxResult } from "./mx";
import { parseName } from "./names";
import { generateCandidates, type GenerateOptions, type PatternId } from "./patterns";
import { bandOf, scoreCandidate, type Band, type SmtpResult } from "./score";

export type FounderInput = {
  fullName: string;
  firstName?: string | null;
  lastName?: string | null;
  domain: string;
  publicEmail?: string | null;
  /** Where publicEmail was published. */
  publicEmailSource?: string | null;
};

export type FoundCandidate = {
  address: string;
  pattern: PatternId | null;
  origin: "public_page" | "pattern" | "corroborated";
  mxOk: boolean | null;
  mxProvider: MxResult["provider"];
  smtpResult: SmtpResult;
  confidence: number;
  band: Band;
  evidence: string[];
};

export function findCandidates(
  f: FounderInput,
  ctx: { mx: MxResult | undefined; format?: DomainFormat; options?: GenerateOptions },
): FoundCandidate[] {
  const mxOk = ctx.mx?.ok ?? null;
  const mxProvider = ctx.mx?.provider ?? null;
  const name = parseName(f.fullName, { first: f.firstName, last: f.lastName });

  // Step 1: the person's own published address ends the waterfall.
  const pub = f.publicEmail && !isGenericAddress(f.publicEmail) ? splitAddress(f.publicEmail) : null;
  if (pub) {
    const s = scoreCandidate({ published: true, mxOk, mxProvider });
    const evidence = f.publicEmailSource ? [`${s.evidence[0]} (${f.publicEmailSource})`, ...s.evidence.slice(1)] : s.evidence;
    return [
      {
        address: `${pub.local}@${pub.domain}`,
        pattern: null,
        origin: "public_page",
        mxOk,
        mxProvider,
        smtpResult: "not_checked",
        confidence: s.confidence,
        band: bandOf(s.confidence, mxProvider),
        evidence,
      },
    ];
  }

  // Steps 2 to 4: patterns, corroboration, MX.
  return generateCandidates(name, f.domain, ctx.options)
    .map((g) => {
      const corroborated = ctx.format?.pattern === g.pattern && ctx.format.conflicts.length === 0 && g.notes.length === 0;
      const s = scoreCandidate({ pattern: g.pattern, prior: g.prior, corroborated, mxOk, mxProvider });
      const evidence = [
        ...name.notes,
        ...g.notes,
        ...s.evidence,
        ...(corroborated && ctx.format ? [`Format ${ctx.format.pattern}@ from ${ctx.format.from.length} published address(es) on ${ctx.format.domain}`] : []),
      ];
      return {
        address: g.address,
        pattern: g.pattern,
        origin: corroborated ? ("corroborated" as const) : ("pattern" as const),
        mxOk,
        mxProvider,
        smtpResult: "not_checked" as const,
        confidence: s.confidence,
        band: bandOf(s.confidence, mxProvider),
        evidence,
      };
    })
    .sort((a, b) => b.confidence - a.confidence);
}
