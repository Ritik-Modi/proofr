// Ranking weights (PLAN.md section 7). Total 100. Every number the scorer
// uses lives here so the ranking can be explained and tweaked in one place.
export const WEIGHTS = {
  /** Your skills vs the startup's published tech stack. */
  stack: {
    max: 30,
    /**
     * Points = max x (stack items you know / stack size), where stacks shorter
     * than this count as this long, so a one-item stack can't give full points.
     */
    minStackSize: 4,
  },
  /** Your interest sectors vs the startup's sectors. */
  sector: { first: 15, eachExtra: 5, max: 20 },
  /** Same institution 15; otherwise studied in the same city 5. */
  education: { sameInstitution: 15, sameCity: 5, max: 15 },
  /** Same past employer. */
  company: { first: 10, max: 10 },
  /** Startup in a city you want to work in 10; startup hires remote and you're open to remote 7. */
  location: { sameCity: 10, remote: 7, max: 10 },
  /** Startup's known stage is one you want 7; it is hiring engineers now +3. */
  stage: { match: 7, hiringEngineers: 3, max: 10 },
  /** Technical founder (CTO-type) for an engineering applicant. */
  role: { technicalFounder: 5, max: 5 },
  /** Below this many points of shared facts the reason falls back to a neutral line. */
  minReasonPoints: 8,
} as const;

export const FEATURES = ["stack", "sector", "education", "company", "location", "stage", "role"] as const;
export type Feature = (typeof FEATURES)[number];

export const MAX_SCORE = FEATURES.reduce((sum, f) => sum + WEIGHTS[f].max, 0);
