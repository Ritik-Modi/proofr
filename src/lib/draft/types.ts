// Inputs and outputs of the draft writer. Plain data, no database types, so
// the module is pure and tested without Postgres.
import type { DraftFact, Evidence, SourceRef, STAGES } from "@/db/schema";
import type { UserFact } from "@/lib/match";

export type { DraftFact, Evidence, UserFact };

export type DraftInput = {
  /** Your name from the CV header (shown on Start); null if the CV had none. */
  sender: { fullName: string | null };
  /** Your confirmed facts, deduped (`prepareFacts` from lib/match). */
  facts: UserFact[];
  person: { fullName: string; firstName: string | null };
  startup: {
    name: string;
    oneLiner: string | null;
    sectors: string[];
    stage: (typeof STAGES)[number] | null;
    hiringSignal: string | null;
    sources: SourceRef[];
  };
  /** `matches.reason_evidence`: the 0 to 2 items the /people reason was built from. */
  reasonEvidence: Evidence[];
  /** `matches.evidence`: all evidence, strongest first. */
  evidence: Evidence[];
};

export type Draft = {
  subject: string;
  body: string;
  factsUsed: DraftFact[];
  /** True when the body claims something you and the founder share. */
  sharedClaim: boolean;
};

export type GeneratedDraft = Draft & {
  generator: "template" | "ollama";
  /** Why the Ollama rewrite was not used, when it was tried. */
  rewriteNote?: string;
};
