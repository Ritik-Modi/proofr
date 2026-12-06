// Right pane: a compact profile of the founder and the "Facts used"
// checklist, so you can see what each sentence of the email rests on.
import Link from "next/link";
import { ArrowUpRight, CircleCheck } from "lucide-react";
import { EvidenceChip, ScoreBar, SourceLink } from "@/components/people/evidence";
import { Badge } from "@/components/ui/badge";
import type { DraftFact } from "@/db/schema";
import type { DraftDTO } from "@/lib/drafts/types";
import { cityName, sectorName, stageName } from "@/lib/match";

const GROUPS: { from: DraftFact["from"]; title: string; hint: string }[] = [
  { from: "shared", title: "What you share", hint: "From match evidence: on your profile and on theirs." },
  { from: "you", title: "About you", hint: "From your confirmed facts on Start." },
  { from: "startup", title: "About the startup", hint: "From the startup's own record." },
];

const KIND_LABEL: Record<string, string> = {
  name: "Your name",
  education: "College",
  education_city: "Study city",
  company: "Past employer",
  skill: "Skill",
  stack: "Stack",
  sector: "Sector",
  stage: "Stage",
  location: "Location",
  one_liner: "What they build",
  hiring: "Hiring",
};

const PART_LABEL: Record<DraftFact["part"], string> = {
  subject: "subject",
  intro: "intro",
  commonality: "commonality",
  why: "why them",
  signoff: "sign-off",
};

export function FactsUsed({ facts }: { facts: DraftFact[] }) {
  return (
    <div className="space-y-4" data-slot="facts-used">
      {GROUPS.map((g) => {
        // Same fact can appear in the subject and the body; list it once.
        const seen = new Set<string>();
        const items = facts.filter((f) => f.from === g.from && !seen.has(`${f.kind}:${f.value}`) && seen.add(`${f.kind}:${f.value}`));
        return (
          <section key={g.from} className="space-y-1.5">
            <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase" title={g.hint}>
              {g.title}
            </h4>
            {items.length ? (
              <ul className="space-y-1.5">
                {items.map((f) => (
                  <li key={`${f.part}:${f.kind}:${f.value}`} className="flex gap-2 text-sm">
                    <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
                    <div className="min-w-0">
                      <div className="truncate" title={f.personFact ? `They have: ${f.personFact}` : f.value}>
                        {f.value}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                        <span>
                          {KIND_LABEL[f.kind] ?? f.kind} · {PART_LABEL[f.part]}
                        </span>
                        {f.personFact && f.personFact !== f.value && <span className="truncate">· theirs: {f.personFact}</span>}
                        {f.sourceUrl && <SourceLink url={f.sourceUrl} />}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                {g.from === "shared" ? "Nothing shared to claim, so the email makes no \u201cwe both\u201d claim." : "None used."}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function DraftProfile({ draft }: { draft: DraftDTO }) {
  const { person, startup, match } = draft;
  return (
    <div className="space-y-3">
      <div>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h3 className="font-semibold">{person.fullName}</h3>
          {person.isTechnical && <Badge variant="outline">technical</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">
          {person.role ?? "Founder"} at{" "}
          <a href={startup.website} target="_blank" rel="noreferrer" className="font-medium text-foreground hover:underline">
            {startup.name}
          </a>
        </p>
      </div>
      {startup.oneLiner && <p className="text-sm">{startup.oneLiner}</p>}
      <div className="flex flex-wrap gap-1">
        {startup.city && <Badge variant="outline" className="font-normal">{cityName(startup.city)}</Badge>}
        {startup.stage && <Badge variant="outline" className="font-normal">{stageName(startup.stage)}</Badge>}
        {startup.sectors.slice(0, 3).map((s) => (
          <Badge key={s} variant="outline" className="font-normal">
            {sectorName(s)}
          </Badge>
        ))}
      </div>
      {match && (
        <div className="space-y-1.5 rounded-lg border bg-muted/30 p-2.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Rank #{match.rank}</span>
            <ScoreBar score={match.score} />
          </div>
          <p className="text-sm">{match.reason}</p>
          {match.reasonEvidence.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {match.reasonEvidence.map((e, i) => (
                <EvidenceChip key={i} e={e} />
              ))}
            </div>
          )}
        </div>
      )}
      <Link href={`/people/${draft.personId}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        Full profile <ArrowUpRight className="size-3.5" />
      </Link>
    </div>
  );
}
