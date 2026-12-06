// Shapes returned by the matches and people API routes and used by /people.
import { z } from "zod";
import { STAGES, type Evidence, type OUTREACH_STATUSES, type SourceRef } from "@/db/schema";

/** Query of GET /api/matches. Unknown or empty values are ignored. */
export const matchFiltersSchema = z.object({
  sector: z.string().trim().min(1).max(40).optional().catch(undefined),
  stage: z.enum(STAGES).optional().catch(undefined),
  city: z.string().trim().min(1).max(40).optional().catch(undefined),
  technical: z
    .string()
    .optional()
    .transform((v) => v === "1" || v === "true" || undefined)
    .catch(undefined),
});
export type MatchFilters = {
  sector?: string;
  stage?: (typeof STAGES)[number];
  city?: string;
  /** Technical founders only. */
  technical?: true;
};

export function parseMatchFilters(params: URLSearchParams | Record<string, string | string[] | undefined>): MatchFilters {
  const get = (k: string) => {
    const v = params instanceof URLSearchParams ? params.get(k) : params[k];
    return (Array.isArray(v) ? v[0] : v) || undefined;
  };
  const parsed = matchFiltersSchema.parse({ sector: get("sector"), stage: get("stage"), city: get("city"), technical: get("technical") });
  return Object.fromEntries(Object.entries(parsed).filter(([, v]) => v !== undefined)) as MatchFilters;
}

export type MatchListItem = {
  personId: string;
  rank: number;
  score: number;
  reason: string;
  /** The evidence the reason was built from (0 to 2 items; empty = neutral fallback). */
  reasonEvidence: Evidence[];
  /** All evidence, strongest first. */
  evidence: Evidence[];
  features: Record<string, number>;
  /** Pipeline status as you see it (follow-up rule applied); null if never drafted. */
  outreachStatus: (typeof OUTREACH_STATUSES)[number] | null;
  person: { fullName: string; role: string | null; isTechnical: boolean };
  startup: {
    name: string;
    slug: string;
    website: string;
    city: string | null;
    stage: (typeof STAGES)[number] | null;
    sectors: string[];
    hiringSignal: string | null;
  };
};

export type MatchesResponse = {
  /** All ranked founders for this profile, before filters. */
  total: number;
  computedAt: string | null;
  filters: MatchFilters;
  options: { sectors: string[]; stages: (typeof STAGES)[number][]; cities: string[] };
  items: MatchListItem[];
};

export type ExperienceDTO = {
  org: string;
  title: string | null;
  startYear: number | null;
  endYear: number | null;
  sourceUrl: string | null;
};

export type PersonDetail = {
  person: {
    id: string;
    fullName: string;
    firstName: string | null;
    role: string | null;
    isTechnical: boolean;
    bio: string | null;
    city: string | null;
    publicUrls: Record<string, string>;
    sources: SourceRef[];
  };
  startup: {
    id: string;
    name: string;
    slug: string;
    website: string;
    domain: string;
    oneLiner: string | null;
    city: string | null;
    stage: (typeof STAGES)[number] | null;
    stageBasis: string | null;
    sectors: string[];
    techStack: string[];
    hiringSignal: string | null;
    remoteOk: boolean;
    foundedYear: number | null;
    teamSize: string | null;
    whyMe: string | null;
    sources: SourceRef[];
  };
  work: ExperienceDTO[];
  education: ExperienceDTO[];
  /** Null when matches haven't been computed for this profile yet. */
  match: {
    rank: number;
    total: number;
    score: number;
    reason: string;
    reasonEvidence: Evidence[];
    evidence: Evidence[];
    features: Record<string, number>;
    computedAt: string;
  } | null;
  /** Placeholder until T7 (email finder) fills email_candidates. */
  emailCandidates: { status: "not_checked"; count: number };
};
