// email_candidates rows → what the profile view gets. Masking happens here,
// on the server, so a hosted page or API response never carries a guessed
// local part (PLAN.md section 6).
import type { emailCandidates } from "@/db/schema";
import { maskAddress } from "@/lib/emailfind/mask";
import { bandOf } from "@/lib/emailfind/score";
import type { EmailCandidatesDTO } from "./types";

type Row = typeof emailCandidates.$inferSelect;

export function toEmailCandidatesDTO(rows: Row[], masked: boolean): EmailCandidatesDTO {
  const sorted = [...rows].sort((a, b) => b.confidence - a.confidence || a.address.localeCompare(b.address));
  return {
    masked,
    checkedAt: sorted.map((c) => c.checkedAt?.toISOString()).filter(Boolean).sort().at(-1) ?? null,
    items: sorted.map((c) => ({
      address: masked ? maskAddress(c.address) : c.address,
      pattern: c.pattern,
      origin: c.origin,
      confidence: c.confidence,
      band: bandOf(c.confidence, c.mxProvider),
      mxProvider: c.mxProvider,
      smtpResult: c.smtpResult,
      // Evidence lines never contain the address, so they need no masking.
      evidence: c.evidence,
    })),
  };
}
