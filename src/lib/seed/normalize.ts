// Turns one validated seed entry into the rows the loader writes. Pure, so it
// is unit tested without a database. Stack, sectors and founder orgs go
// through the same `@/lib/cv` normalisers as the user's CV facts, so matching
// (T4) compares like with like: "Next.js" and "nextjs" both become "nextjs",
// "IIT Bombay" becomes "iit-bombay", "Razorpay" becomes "razorpay".
import type { SourceRef } from "@/db/schema";
import { normalizeCompany, normalizeFact } from "@/lib/cv";
import type { SeedFounder, SeedStartup } from "./schema";

export type StartupRow = {
  slug: string;
  name: string;
  domain: string;
  website: string;
  city: string;
  sectors: string[];
  stage: SeedStartup["stage"];
  stageBasis: string | null;
  oneLiner: string;
  foundedYear: number | null;
  teamSize: string | null;
  techStack: string[];
  hiringSignal: string | null;
  remoteOk: boolean;
  whyMe: string;
  genericEmail: string | null;
  sources: SourceRef[];
  verifiedAt: Date;
};

export type ExperienceRow = {
  kind: "work" | "education";
  org: string;
  orgNormalized: string;
  title: string | null;
  startYear: number | null;
  endYear: number | null;
  sourceUrl: string;
};

export type PersonRow = {
  fullName: string;
  firstName: string;
  lastName: string | null;
  role: string;
  isTechnical: boolean;
  bio: string | null;
  city: string;
  publicUrls: Record<string, string>;
  publicEmail: string | null;
  sources: SourceRef[];
  experiences: ExperienceRow[];
};

const unique = <T>(xs: T[]) => [...new Set(xs)];

/** "Abhishek E" -> ["Abhishek", "E"]; single names get a null last name. */
export function splitName(fullName: string): { firstName: string; lastName: string | null } {
  const parts = fullName.trim().split(/\s+/);
  return { firstName: parts[0]!, lastName: parts.length > 1 ? parts.slice(1).join(" ") : null };
}

export function normalizeStack(stack: string[]): string[] {
  return unique(stack.map((s) => normalizeFact("skill", s).normalized).filter(Boolean));
}

export function normalizeSectors(sectors: string[]): string[] {
  return unique(sectors.map((s) => normalizeFact("interest", s).normalized).filter(Boolean));
}

export function normalizeOrg(kind: "work" | "education", org: string): string {
  return kind === "education" ? normalizeFact("education", org).normalized : normalizeCompany(org);
}

function toPerson(f: SeedFounder, city: string): PersonRow {
  const experiences = f.experiences.map<ExperienceRow>((e) => ({
    kind: e.kind,
    org: e.org,
    orgNormalized: normalizeOrg(e.kind, e.org),
    title: e.title ?? null,
    startYear: e.start_year ?? null,
    endYear: e.end_year ?? null,
    sourceUrl: e.source_url,
  }));
  // A person's sources: the page that names them, plus every page a fact came from.
  const sourceUrls = unique([f.public_urls.company_page, ...experiences.map((e) => e.sourceUrl)]);
  return {
    fullName: f.full_name,
    ...splitName(f.full_name),
    role: f.role,
    isTechnical: f.is_technical,
    bio: f.bio,
    city,
    publicUrls: { ...f.public_urls },
    publicEmail: f.public_email,
    sources: sourceUrls.map((url) => ({ url })),
    experiences,
  };
}

export function toRows(s: SeedStartup): { startup: StartupRow; people: PersonRow[] } {
  return {
    startup: {
      slug: s.slug,
      name: s.name,
      domain: s.domain,
      website: s.website,
      city: s.city,
      sectors: normalizeSectors(s.sectors),
      stage: s.stage,
      stageBasis: s.stage_basis,
      oneLiner: s.one_liner,
      foundedYear: s.founded_year,
      teamSize: s.team_size,
      techStack: normalizeStack(s.tech_stack),
      hiringSignal: s.hiring_signal,
      remoteOk: s.remote_ok,
      whyMe: s.why_me,
      genericEmail: s.generic_email,
      sources: s.sources.map((src) => ({ url: src.url, ...(src.note ? { note: src.note } : {}) })),
      verifiedAt: new Date(`${s.verified_at}T00:00:00+05:30`),
    },
    people: s.founders.map((f) => toPerson(f, s.city)),
  };
}
