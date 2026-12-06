// Read model for the /data explorer: every startup with its founders and
// their sourced facts, plus counts by source type. Server only.
import { asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { emailCandidates, experiences, people, startups } from "@/db/schema";
import { emailStats, type EmailStats } from "@/lib/emailfind/stats";

export type SourceKind = "yc" | "own_site" | "news" | "github";

/** Classifies a source URL for the "how this was sourced" counts. */
export function sourceKind(url: string, startupDomain?: string): SourceKind {
  const host = new URL(url).hostname.replace(/^www\./, "");
  if (host === "ycombinator.com") return "yc";
  if (host === "github.com") return "github";
  if (startupDomain && (host === startupDomain || host.endsWith(`.${startupDomain}`))) return "own_site";
  return "news";
}

export type ExplorerFact = {
  kind: "work" | "education";
  org: string;
  title: string | null;
  startYear: number | null;
  endYear: number | null;
  sourceUrl: string | null;
};

export type ExplorerFounder = {
  id: string;
  fullName: string;
  role: string | null;
  isTechnical: boolean;
  bio: string | null;
  publicUrls: Record<string, string>;
  facts: ExplorerFact[];
};

export type ExplorerStartup = {
  id: string;
  slug: string;
  name: string;
  website: string;
  domain: string;
  oneLiner: string | null;
  city: string | null;
  stage: string | null;
  stageBasis: string | null;
  foundedYear: number | null;
  teamSize: string | null;
  sectors: string[];
  techStack: string[];
  hiringSignal: string | null;
  remoteOk: boolean;
  whyMe: string | null;
  sources: { url: string; note?: string; kind: SourceKind }[];
  verifiedAt: string | null;
  founders: ExplorerFounder[];
};

export type ExplorerData = {
  startups: ExplorerStartup[];
  totals: { startups: number; founders: number; facts: number; technicalFounders: number };
  /** Distinct source pages per kind, across startups and founder facts. */
  sourcePages: Record<SourceKind, number>;
  /** Email finder results (`pnpm emails:find`); candidates is 0 before it runs. */
  emails: EmailStats;
};

export async function getExplorerData(): Promise<ExplorerData> {
  const db = getDb();
  const rows = await db.select().from(startups).orderBy(asc(startups.name));
  const ids = rows.map((r) => r.id);
  const persons = ids.length
    ? await db.select().from(people).where(inArray(people.startupId, ids)).orderBy(asc(people.createdAt))
    : [];
  const personIds = persons.map((p) => p.id);
  const exps = personIds.length
    ? await db.select().from(experiences).where(inArray(experiences.personId, personIds)).orderBy(asc(experiences.createdAt))
    : [];

  const factsByPerson = new Map<string, ExplorerFact[]>();
  for (const e of exps) {
    const list = factsByPerson.get(e.personId) ?? [];
    list.push({ kind: e.kind, org: e.org, title: e.title, startYear: e.startYear, endYear: e.endYear, sourceUrl: e.sourceUrl });
    factsByPerson.set(e.personId, list);
  }
  const foundersByStartup = new Map<string, ExplorerFounder[]>();
  for (const p of persons) {
    const list = foundersByStartup.get(p.startupId) ?? [];
    list.push({
      id: p.id,
      fullName: p.fullName,
      role: p.role,
      isTechnical: p.isTechnical,
      bio: p.bio,
      publicUrls: p.publicUrls,
      facts: factsByPerson.get(p.id) ?? [],
    });
    foundersByStartup.set(p.startupId, list);
  }

  const pages: Record<SourceKind, Set<string>> = { yc: new Set(), own_site: new Set(), news: new Set(), github: new Set() };
  const list = rows.map<ExplorerStartup>((r) => {
    const sources = r.sources.map((s) => ({ ...s, kind: sourceKind(s.url, r.domain) }));
    for (const s of sources) pages[s.kind].add(s.url);
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      website: r.website,
      domain: r.domain,
      oneLiner: r.oneLiner,
      city: r.city,
      stage: r.stage,
      stageBasis: r.stageBasis,
      foundedYear: r.foundedYear,
      teamSize: r.teamSize,
      sectors: r.sectors,
      techStack: r.techStack,
      hiringSignal: r.hiringSignal,
      remoteOk: r.remoteOk,
      whyMe: r.whyMe,
      sources,
      verifiedAt: r.verifiedAt ? r.verifiedAt.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : null,
      founders: foundersByStartup.get(r.id) ?? [],
    };
  });
  for (const e of exps) {
    if (!e.sourceUrl) continue;
    const startup = list.find((s) => s.founders.some((f) => f.id === e.personId));
    pages[sourceKind(e.sourceUrl, startup?.domain)].add(e.sourceUrl);
  }

  const candidateRows = await db
    .select({
      personId: emailCandidates.personId,
      domain: startups.domain,
      confidence: emailCandidates.confidence,
      mxProvider: emailCandidates.mxProvider,
      smtpResult: emailCandidates.smtpResult,
    })
    .from(emailCandidates)
    .innerJoin(people, eq(emailCandidates.personId, people.id))
    .innerJoin(startups, eq(people.startupId, startups.id));

  return {
    emails: emailStats(candidateRows),
    startups: list,
    totals: {
      startups: list.length,
      founders: persons.length,
      facts: exps.length,
      technicalFounders: persons.filter((p) => p.isTechnical).length,
    },
    sourcePages: {
      yc: pages.yc.size,
      own_site: pages.own_site.size,
      news: pages.news.size,
      github: pages.github.size,
    },
  };
}
