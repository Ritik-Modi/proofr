// Inputs and outputs of the matcher. Plain data, no database types, so the
// whole module is pure and unit tested without Postgres.
import type { Evidence, FACT_KINDS, STAGES } from "@/db/schema";
import type { Feature } from "./weights";

export type { Evidence };

/** One of the user's confirmed facts (`profile_facts` row, confirmed = true). */
export type UserFact = {
  kind: (typeof FACT_KINDS)[number];
  value: string;
  normalized: string;
};

export type CandidateExperience = {
  kind: "work" | "education";
  org: string;
  orgNormalized: string;
  title: string | null;
  sourceUrl: string | null;
};

/** A founder plus their startup, as stored in the database. */
export type Candidate = {
  person: {
    id: string;
    fullName: string;
    role: string | null;
    isTechnical: boolean;
  };
  startup: {
    name: string;
    city: string | null;
    sectors: string[];
    stage: (typeof STAGES)[number] | null;
    techStack: string[];
    hiringSignal: string | null;
    remoteOk: boolean;
    foundedYear: number | null;
    sources: { url: string; note?: string }[];
  };
  experiences: CandidateExperience[];
};

/**
 * Evidence types. The first group are shared facts (both sides have them) and
 * can be claimed in a reason; `hiring` and `role` are fit signals about the
 * person only and never appear as "you both ..." claims.
 */
export const SHARED_TYPES = ["stack", "sector", "education", "education_city", "company", "location", "stage"] as const;
export const SIGNAL_TYPES = ["hiring", "role"] as const;
export type SharedType = (typeof SHARED_TYPES)[number];
export type SignalType = (typeof SIGNAL_TYPES)[number];
export type EvidenceType = SharedType | SignalType;

export type TypedEvidence = Evidence & { type: EvidenceType };

/** Evidence with the points it added. Points are dropped before storing. */
export type ScoredEvidence = TypedEvidence & { points: number };

export type FeatureResult = { points: number; evidence: ScoredEvidence[] };

/** One value in a reason string and the evidence type it came from. */
export type ReasonSlot = { type: EvidenceType | "fallback_sector" | "fallback_city" | "fallback_stage"; value: string };

export type Reason = {
  text: string;
  slots: ReasonSlot[];
  /** True when evidence was weak and the neutral line was used. */
  fallback: boolean;
  /** The (at most two) evidence items the reason was built from. */
  used: TypedEvidence[];
};

export type MatchResult = {
  personId: string;
  score: number;
  rank: number;
  features: Record<Feature, number>;
  /** All evidence, strongest first. */
  evidence: TypedEvidence[];
  reason: Reason;
};
