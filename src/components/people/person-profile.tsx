// Profile view of one founder (PLAN.md Step 3). Used inside the /people
// sheet and on the deep-linkable /people/[id] page. No hooks, so it renders
// on the server or the client.
import Link from "next/link";
import { ArrowUpRight, Briefcase, GraduationCap, Mail, MailSearch } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FEATURES, WEIGHTS, cityName, sectorName, skillName, stageName } from "@/lib/match";
import type { ExperienceDTO, PersonDetail } from "@/lib/people/types";
import { EvidenceChip, ScoreBar, SourceLink, evidenceLabel } from "./evidence";

const FEATURE_LABEL: Record<(typeof FEATURES)[number], string> = {
  stack: "Stack overlap",
  sector: "Sector",
  education: "Education",
  company: "Past employer",
  location: "Location",
  stage: "Stage and hiring",
  role: "Technical founder",
};

function years(e: ExperienceDTO) {
  if (e.startYear && e.endYear) return `${e.startYear}–${e.endYear}`;
  return e.endYear ? `${e.endYear}` : e.startYear ? `${e.startYear}–` : null;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h3>
      {children}
    </section>
  );
}

function Timeline({ items, icon: Icon }: { items: ExperienceDTO[]; icon: typeof Briefcase }) {
  return (
    <ol className="space-y-2 border-l pl-4">
      {items.map((e, i) => (
        <li key={i} className="relative">
          <span className="absolute top-1 -left-[1.4rem] flex size-3.5 items-center justify-center rounded-full border bg-background">
            <Icon className="size-2" aria-hidden />
          </span>
          <div className="text-sm">
            <span className="font-medium">{e.org}</span>
            {e.title && <span className="text-muted-foreground"> · {e.title}</span>}
            {years(e) && <span className="text-xs text-muted-foreground"> · {years(e)}</span>}
          </div>
          {e.sourceUrl && <SourceLink url={e.sourceUrl} />}
        </li>
      ))}
    </ol>
  );
}

function Chips({ ids, name }: { ids: string[]; name: (id: string) => string }) {
  if (!ids.length) return <span className="text-xs text-muted-foreground">not published</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {ids.map((id) => (
        <Badge key={id} variant="outline" className="font-normal">
          {name(id)}
        </Badge>
      ))}
    </span>
  );
}

export function PersonProfile({ detail, showOpenLink = false }: { detail: PersonDetail; showOpenLink?: boolean }) {
  const { person, startup, work, education, match } = detail;
  const otherLinks = Object.entries(person.publicUrls).filter(([k]) => k !== "company_page");

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h2 className="text-xl font-semibold tracking-tight">{person.fullName}</h2>
          {person.isTechnical && <Badge variant="outline">technical</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">
          {person.role ?? "Founder"} at{" "}
          <a href={startup.website} target="_blank" rel="noreferrer" className="font-medium text-foreground underline-offset-2 hover:underline">
            {startup.name}
          </a>
          {startup.city && ` · ${cityName(startup.city)}`}
        </p>
        {person.bio && <p className="pt-1 text-sm">{person.bio}</p>}
        <div className="flex flex-wrap gap-3 pt-1">
          {person.publicUrls.company_page && <SourceLink url={person.publicUrls.company_page} label="Company page" />}
          {otherLinks.map(([k, url]) => (
            <SourceLink key={k} url={url} label={k === "x" ? "X" : k} />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href={`/drafts?person=${person.id}`}>
            <Mail /> Draft email
          </Link>
        </Button>
        {showOpenLink && (
          <Button variant="outline" asChild>
            <Link href={`/people/${person.id}`}>
              Open full page <ArrowUpRight />
            </Link>
          </Button>
        )}
      </div>

      <Section title="What you have in common">
        {match ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="font-medium">
                #{match.rank} of {match.total}
              </span>
              <ScoreBar score={match.score} />
            </div>
            <p className="text-sm">{match.reason}</p>
            {match.evidence.length ? (
              <ul className="space-y-2">
                {match.evidence.map((e, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <EvidenceChip e={e} />
                    <span className="text-muted-foreground">
                      {evidenceLabel(e.type)}: you have <span className="text-foreground">{e.userFact}</span>, they have{" "}
                      <span className="text-foreground">{e.personFact}</span>
                    </span>
                    {e.sourceUrl && <SourceLink url={e.sourceUrl} />}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing in common in the facts you confirmed, so the line above only describes the startup.</p>
            )}
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer">Score breakdown</summary>
              <table className="mt-2">
                <tbody>
                  {FEATURES.map((f) => (
                    <tr key={f}>
                      <td className="pr-4">{FEATURE_LABEL[f]}</td>
                      <td className="text-right tabular-nums">
                        {match.features[f] ?? 0} / {WEIGHTS[f].max}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Confirm your facts on <Link href="/start" className="underline">Start</Link> to see what you have in common.
          </p>
        )}
      </Section>

      <Section title="Company">
        <div className="space-y-2 rounded-lg border p-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <a href={startup.website} target="_blank" rel="noreferrer" className="font-medium underline-offset-2 hover:underline">
              {startup.name} <span className="font-normal text-muted-foreground">{startup.domain}</span>
            </a>
            <span className="text-xs text-muted-foreground">
              {[startup.foundedYear && `Founded ${startup.foundedYear}`, startup.teamSize && `${startup.teamSize} people`].filter(Boolean).join(" · ")}
            </span>
          </div>
          {startup.oneLiner && <p>{startup.oneLiner}</p>}
          <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1.5">
            <dt className="text-muted-foreground">Stage</dt>
            <dd>
              {startup.stage ? (
                <span title={startup.stageBasis ?? undefined}>{stageName(startup.stage)}</span>
              ) : (
                <span className="text-muted-foreground">unknown (no page we read names the round)</span>
              )}
            </dd>
            <dt className="text-muted-foreground">City</dt>
            <dd>
              {startup.city ? cityName(startup.city) : "unknown"}
              {startup.remoteOk && " · hires remote"}
            </dd>
            <dt className="text-muted-foreground">Sectors</dt>
            <dd>
              <Chips ids={startup.sectors} name={sectorName} />
            </dd>
            <dt className="text-muted-foreground">Stack</dt>
            <dd>
              <Chips ids={startup.techStack} name={skillName} />
            </dd>
            <dt className="text-muted-foreground">Hiring</dt>
            <dd>{startup.hiringSignal ?? <span className="text-muted-foreground">no public signal</span>}</dd>
            {startup.whyMe && (
              <>
                <dt className="text-muted-foreground">Why listed</dt>
                <dd>{startup.whyMe}</dd>
              </>
            )}
          </dl>
          <div className="flex flex-wrap gap-3 pt-1">
            {startup.sources.map((s) => (
              <SourceLink key={s.url} url={s.url} label={s.note?.split(":")[0] ?? "source"} />
            ))}
          </div>
        </div>
      </Section>

      <Section title="Experience">
        {work.length ? <Timeline items={work} icon={Briefcase} /> : <p className="text-sm text-muted-foreground">No past roles on the pages we read.</p>}
      </Section>

      <Section title="Education">
        {education.length ? (
          <Timeline items={education} icon={GraduationCap} />
        ) : (
          <p className="text-sm text-muted-foreground">No education on the pages we read.</p>
        )}
      </Section>

      <Section title="Email">
        {/* Filled by the email finder (T7): candidates with confidence, masked when hosted. */}
        <div className="flex items-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground" data-slot="email-candidates">
          <MailSearch className="size-4" aria-hidden />
          {detail.emailCandidates.count
            ? `${detail.emailCandidates.count} candidate addresses found.`
            : "Not looked up yet. Test sends always go to you, never to the founder."}
        </div>
      </Section>
    </div>
  );
}
