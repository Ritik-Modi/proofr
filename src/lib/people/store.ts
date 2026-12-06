// Database side of matching: load founders as candidates, store ranked
// matches per profile, and read the /people list and profile view. Server
// only. Every read and write is scoped by the session's profile id.
import { and, arrayContains, asc, eq, inArray, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { STAGES, emailCandidates, experiences, matches, people, profileFacts, startups } from "@/db/schema";
import { shouldMaskEmails } from "@/lib/emailfind/mask";
import { prepareFacts, rankCandidates, type Candidate } from "@/lib/match";
import { outreachStatusByPerson } from "@/lib/outreach/store";
import { toEmailCandidatesDTO } from "./email-candidates";
import type { MatchFilters, MatchListItem, MatchesResponse, PersonDetail } from "./types";

async function loadCandidates(): Promise<Candidate[]> {
  const db = getDb();
  const rows = await db
    .select({ person: people, startup: startups })
    .from(people)
    .innerJoin(startups, eq(people.startupId, startups.id))
    .where(eq(people.optOut, false));
  const ids = rows.map((r) => r.person.id);
  const exps = ids.length
    ? await db.select().from(experiences).where(inArray(experiences.personId, ids)).orderBy(asc(experiences.createdAt), asc(experiences.id))
    : [];
  return rows.map(({ person, startup }) => ({
    person: { id: person.id, fullName: person.fullName, role: person.role, isTechnical: person.isTechnical },
    startup: {
      name: startup.name,
      city: startup.city,
      sectors: startup.sectors,
      stage: startup.stage,
      techStack: startup.techStack,
      hiringSignal: startup.hiringSignal,
      remoteOk: startup.remoteOk,
      foundedYear: startup.foundedYear,
      sources: startup.sources,
    },
    experiences: exps
      .filter((e) => e.personId === person.id)
      .map((e) => ({ kind: e.kind, org: e.org, orgNormalized: e.orgNormalized, title: e.title, sourceUrl: e.sourceUrl })),
  }));
}

/**
 * Scores every founder against this profile's confirmed facts and replaces
 * the stored matches. With no confirmed facts the matches are cleared.
 */
export async function computeMatches(profileId: string): Promise<{ count: number; computedAt: string | null }> {
  const db = getDb();
  const facts = prepareFacts(
    await db
      .select({ kind: profileFacts.kind, value: profileFacts.value, normalized: profileFacts.normalized, confirmed: profileFacts.confirmed })
      .from(profileFacts)
      .where(eq(profileFacts.profileId, profileId))
      .orderBy(asc(profileFacts.createdAt), asc(profileFacts.id)),
  );
  const ranked = facts.length ? rankCandidates(facts, await loadCandidates()) : [];
  const computedAt = new Date();
  await db.transaction(async (tx) => {
    await tx.delete(matches).where(eq(matches.profileId, profileId));
    if (ranked.length) {
      await tx.insert(matches).values(
        ranked.map((r) => ({
          profileId,
          personId: r.personId,
          score: r.score,
          rank: r.rank,
          features: r.features,
          evidence: r.evidence,
          reason: r.reason.text,
          reasonEvidence: r.reason.used,
          computedAt,
        })),
      );
    }
  });
  return { count: ranked.length, computedAt: ranked.length ? computedAt.toISOString() : null };
}

/**
 * Keeps stored matches in step with the facts: called after every fact
 * change, so a reason never rests on a fact that was removed or edited.
 * Recomputes when forced (on confirm) or when matches already exist.
 */
export async function refreshMatches(profileId: string, force = false) {
  if (force || (await hasMatches(profileId))) return computeMatches(profileId);
  return undefined;
}

export async function hasMatches(profileId: string): Promise<boolean> {
  const [row] = await getDb().select({ id: matches.id }).from(matches).where(eq(matches.profileId, profileId)).limit(1);
  return Boolean(row);
}

export async function listMatches(profileId: string, filters: MatchFilters = {}): Promise<MatchesResponse> {
  const db = getDb();
  const where: SQL[] = [eq(matches.profileId, profileId)];
  if (filters.sector) where.push(arrayContains(startups.sectors, [filters.sector]));
  if (filters.stage) where.push(eq(startups.stage, filters.stage));
  if (filters.city) where.push(eq(startups.city, filters.city));
  if (filters.technical) where.push(eq(people.isTechnical, true));

  const rows = await db
    .select({ match: matches, person: people, startup: startups })
    .from(matches)
    .innerJoin(people, eq(matches.personId, people.id))
    .innerJoin(startups, eq(people.startupId, startups.id))
    .where(and(...where))
    .orderBy(asc(matches.rank));

  const total = await db.$count(matches, eq(matches.profileId, profileId));
  const [latest] = await db.select({ computedAt: matches.computedAt }).from(matches).where(eq(matches.profileId, profileId)).limit(1);

  const options = await db.select({ sectors: startups.sectors, stage: startups.stage, city: startups.city }).from(startups);
  const uniq = (xs: string[]) => [...new Set(xs)].sort();
  const statuses = await outreachStatusByPerson(profileId);

  const items = rows.map<MatchListItem>(({ match, person, startup }) => ({
    personId: person.id,
    rank: match.rank,
    score: match.score,
    reason: match.reason,
    reasonEvidence: match.reasonEvidence,
    evidence: match.evidence,
    features: match.features,
    outreachStatus: statuses.get(person.id) ?? null,
    person: { fullName: person.fullName, role: person.role, isTechnical: person.isTechnical },
    startup: {
      name: startup.name,
      slug: startup.slug,
      website: startup.website,
      city: startup.city,
      stage: startup.stage,
      sectors: startup.sectors,
      hiringSignal: startup.hiringSignal,
    },
  }));

  return {
    total,
    computedAt: latest?.computedAt.toISOString() ?? null,
    filters,
    options: {
      sectors: uniq(options.flatMap((o) => o.sectors)),
      stages: STAGES.filter((s) => options.some((o) => o.stage === s)),
      cities: uniq(options.flatMap((o) => (o.city ? [o.city] : []))),
    },
    items,
  };
}

export async function getPersonDetail(profileId: string, personId: string): Promise<PersonDetail | null> {
  const db = getDb();
  const [row] = await db
    .select({ person: people, startup: startups })
    .from(people)
    .innerJoin(startups, eq(people.startupId, startups.id))
    .where(eq(people.id, personId));
  if (!row) return null;
  const { person, startup } = row;
  const exps = await db
    .select()
    .from(experiences)
    .where(eq(experiences.personId, personId))
    .orderBy(asc(experiences.createdAt), asc(experiences.id));
  const [match] = await db
    .select()
    .from(matches)
    .where(and(eq(matches.profileId, profileId), eq(matches.personId, personId)));
  const total = match ? await db.$count(matches, eq(matches.profileId, profileId)) : 0;
  // Filled by `pnpm emails:find`; masked in toEmailCandidatesDTO when hosted.
  const candidates = await db.select().from(emailCandidates).where(eq(emailCandidates.personId, personId));

  const toExp = (e: (typeof exps)[number]) => ({
    org: e.org,
    title: e.title,
    startYear: e.startYear,
    endYear: e.endYear,
    sourceUrl: e.sourceUrl,
  });

  return {
    person: {
      id: person.id,
      fullName: person.fullName,
      firstName: person.firstName,
      role: person.role,
      isTechnical: person.isTechnical,
      bio: person.bio,
      city: person.city,
      publicUrls: person.publicUrls,
      sources: person.sources,
    },
    startup: {
      id: startup.id,
      name: startup.name,
      slug: startup.slug,
      website: startup.website,
      domain: startup.domain,
      oneLiner: startup.oneLiner,
      city: startup.city,
      stage: startup.stage,
      stageBasis: startup.stageBasis,
      sectors: startup.sectors,
      techStack: startup.techStack,
      hiringSignal: startup.hiringSignal,
      remoteOk: startup.remoteOk,
      foundedYear: startup.foundedYear,
      teamSize: startup.teamSize,
      whyMe: startup.whyMe,
      sources: startup.sources,
    },
    work: exps.filter((e) => e.kind === "work").map(toExp),
    education: exps.filter((e) => e.kind === "education").map(toExp),
    match: match
      ? {
          rank: match.rank,
          total,
          score: match.score,
          reason: match.reason,
          reasonEvidence: match.reasonEvidence,
          evidence: match.evidence,
          features: match.features,
          computedAt: match.computedAt.toISOString(),
        }
      : null,
    emailCandidates: toEmailCandidatesDTO(candidates, shouldMaskEmails()),
  };
}
