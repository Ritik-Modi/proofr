// Database schema (PLAN.md section 3). Every table has a uuid id and created_at.
// Enum-like columns are plain text with a TypeScript union, so adding a value
// later doesn't need a Postgres enum migration.
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const FACT_KINDS = [
  "education",
  "company",
  "skill",
  "interest",
  "location",
  "activity",
  "hometown",
  // Preferred startup stage from the answers (normalized to a STAGES value).
  "stage",
] as const;
export const FACT_SOURCES = ["cv", "answer", "manual"] as const;
export const STAGES = ["pre-seed", "seed", "series-a", "series-b+"] as const;
export const EXPERIENCE_KINDS = ["work", "education"] as const;
export const EMAIL_ORIGINS = ["public_page", "pattern", "corroborated"] as const;
// "none" = the domain has no MX record (null when the lookup failed).
export const MX_PROVIDERS = ["google", "microsoft", "zoho", "other", "none"] as const;
export const SMTP_RESULTS = [
  "not_checked",
  "deliverable",
  "undeliverable",
  "catch_all",
  "unknown",
] as const;
export const DRAFT_GENERATORS = ["template", "ollama"] as const;
export const OUTREACH_STATUSES = [
  "drafted",
  "test_sent",
  "sent",
  "replied",
  "follow_up_due",
  "followed_up",
  "meeting_booked",
  "closed",
  "no_response",
] as const;
export const OUTREACH_EVENT_TYPES = [
  "drafted",
  "edited",
  "test_sent",
  "marked_sent",
  "replied",
  "followed_up",
  "meeting_booked",
  "closed",
  "no_response",
  "note",
  "next_step",
] as const;

/** A source reference stored on startups/people: a URL plus optional note. */
export type SourceRef = { url: string; note?: string };

/** One matched pair of facts behind a reason string (PLAN.md section 7). */
export type Evidence = {
  type: string;
  userFact: string;
  personFact: string;
  sourceUrl: string | null;
};

/**
 * One fact a draft email rests on (`drafts.facts_used`), shown as the
 * "Facts used" checklist. `part` says which sentence used it; `from` says
 * whose record it comes from: your confirmed facts, a fact you share with the
 * founder (match evidence), or the startup's own record.
 */
export type DraftFact = {
  part: "subject" | "intro" | "commonality" | "why" | "signoff";
  from: "you" | "shared" | "startup";
  kind: string;
  /** The text as it appears in the email. */
  value: string;
  /** For shared facts: the founder's side as stored (e.g. "IIT Bombay (B.Tech)"). */
  personFact?: string;
  sourceUrl: string | null;
};

// ---------- the user's side ----------

export const profiles = pgTable("profiles", {
  id: id(),
  sessionId: text("session_id").notNull().unique(),
  fullName: text("full_name"),
  headline: text("headline"),
  city: text("city"),
  cvText: text("cv_text"),
  cvFilename: text("cv_filename"),
  /** Raw onboarding answers, so the form can be refilled. Facts are derived from them. */
  answers: jsonb("answers").$type<Record<string, unknown>>(),
  onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const profileFacts = pgTable(
  "profile_facts",
  {
    id: id(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: FACT_KINDS }).notNull(),
    value: text("value").notNull(),
    normalized: text("normalized").notNull(),
    source: text("source", { enum: FACT_SOURCES }).notNull(),
    confirmed: boolean("confirmed").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("profile_facts_profile_idx").on(t.profileId)],
);

// ---------- the database of startups and founders ----------

export const startups = pgTable("startups", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  domain: text("domain").notNull(),
  website: text("website").notNull(),
  city: text("city"),
  sectors: text("sectors").array().notNull().default([]),
  stage: text("stage", { enum: STAGES }),
  /** How `stage` was decided, e.g. "named_round: $6.3M seed (TechCrunch)". Null when stage is unknown. */
  stageBasis: text("stage_basis"),
  /** One-line description of the product, paraphrased or from the YC page. */
  oneLiner: text("one_liner"),
  foundedYear: integer("founded_year"),
  teamSize: text("team_size"),
  techStack: text("tech_stack").array().notNull().default([]),
  hiringSignal: text("hiring_signal"),
  remoteOk: boolean("remote_ok").notNull().default(false),
  whyMe: text("why_me"),
  genericEmail: text("generic_email"),
  sources: jsonb("sources").$type<SourceRef[]>().notNull().default([]),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const people = pgTable(
  "people",
  {
    id: id(),
    startupId: uuid("startup_id")
      .notNull()
      .references(() => startups.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    firstName: text("first_name"),
    lastName: text("last_name"),
    role: text("role"),
    isTechnical: boolean("is_technical").notNull().default(false),
    bio: text("bio"),
    city: text("city"),
    publicUrls: jsonb("public_urls")
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
    publicEmail: text("public_email"),
    sources: jsonb("sources").$type<SourceRef[]>().notNull().default([]),
    optOut: boolean("opt_out").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("people_startup_idx").on(t.startupId)],
);

export const experiences = pgTable(
  "experiences",
  {
    id: id(),
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: EXPERIENCE_KINDS }).notNull(),
    org: text("org").notNull(),
    orgNormalized: text("org_normalized").notNull(),
    title: text("title"),
    startYear: integer("start_year"),
    endYear: integer("end_year"),
    sourceUrl: text("source_url"),
    createdAt: createdAt(),
  },
  (t) => [index("experiences_person_idx").on(t.personId)],
);

export const emailCandidates = pgTable(
  "email_candidates",
  {
    id: id(),
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    address: text("address").notNull(),
    pattern: text("pattern"),
    origin: text("origin", { enum: EMAIL_ORIGINS }).notNull(),
    mxOk: boolean("mx_ok"),
    mxProvider: text("mx_provider", { enum: MX_PROVIDERS }),
    smtpResult: text("smtp_result", { enum: SMTP_RESULTS })
      .notNull()
      .default("not_checked"),
    confidence: integer("confidence").notNull().default(0),
    evidence: jsonb("evidence").$type<string[]>().notNull().default([]),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("email_candidates_person_idx").on(t.personId),
    uniqueIndex("email_candidates_person_address_uq").on(t.personId, t.address),
  ],
);

// ---------- matching, drafts and outreach (per profile) ----------

export const matches = pgTable(
  "matches",
  {
    id: id(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    score: real("score").notNull(),
    rank: integer("rank").notNull(),
    features: jsonb("features").$type<Record<string, number>>().notNull(),
    evidence: jsonb("evidence").$type<Evidence[]>().notNull(),
    reason: text("reason").notNull(),
    /** The (at most two) evidence items the reason was built from; empty when the neutral fallback was used. */
    reasonEvidence: jsonb("reason_evidence").$type<Evidence[]>().notNull().default([]),
    computedAt: timestamp("computed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("matches_profile_person_uq").on(t.profileId, t.personId)],
);

export const drafts = pgTable(
  "drafts",
  {
    id: id(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    factsUsed: jsonb("facts_used").$type<DraftFact[]>().notNull().default([]),
    generator: text("generator", { enum: DRAFT_GENERATORS })
      .notNull()
      .default("template"),
    edited: boolean("edited").notNull().default(false),
    updatedAt: updatedAt(),
    createdAt: createdAt(),
  },
  // One live draft per person per profile.
  (t) => [uniqueIndex("drafts_profile_person_uq").on(t.profileId, t.personId)],
);

export const outreach = pgTable(
  "outreach",
  {
    id: id(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    status: text("status", { enum: OUTREACH_STATUSES })
      .notNull()
      .default("drafted"),
    nextStep: text("next_step"),
    nextStepOn: date("next_step_on"),
    notes: text("notes"),
    updatedAt: updatedAt(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("outreach_profile_person_uq").on(t.profileId, t.personId)],
);

export const outreachEvents = pgTable(
  "outreach_events",
  {
    id: id(),
    outreachId: uuid("outreach_id")
      .notNull()
      .references(() => outreach.id, { onDelete: "cascade" }),
    type: text("type", { enum: OUTREACH_EVENT_TYPES }).notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index("outreach_events_outreach_idx").on(t.outreachId)],
);
