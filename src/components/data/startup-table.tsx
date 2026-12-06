"use client";

// The /data explorer table. Each startup row expands into its founders and
// every fact we hold on them, each with a link to the page it came from.
import { ChevronRight, ExternalLink, GraduationCap, Briefcase, Search } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ExplorerFounder, ExplorerStartup, SourceKind } from "@/lib/data/explorer";
import { cn } from "@/lib/utils";

export type Labels = {
  city: Record<string, string>;
  sector: Record<string, string>;
  stage: Record<string, string>;
  skill: Record<string, string>;
};

const SOURCE_LABEL: Record<SourceKind, string> = { yc: "YC", own_site: "Site", news: "News", github: "GitHub" };

function hostOf(url: string) {
  return new URL(url).hostname.replace(/^www\./, "");
}

function SourceLink({ url, label, title }: { url: string; label: string; title?: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      title={title ?? url}
      className="inline-flex items-center gap-0.5 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
    >
      {label}
      <ExternalLink className="size-3" aria-hidden />
    </a>
  );
}

function years(start: number | null, end: number | null) {
  if (start && end) return `${start}–${end}`;
  if (end) return `${end}`;
  if (start) return `${start}–`;
  return null;
}

function FounderCard({ f }: { f: ExplorerFounder }) {
  const extra = Object.entries(f.publicUrls).filter(([k]) => k !== "company_page");
  return (
    <div className="rounded-lg border bg-background p-3">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-medium">{f.fullName}</span>
        <span className="text-sm text-muted-foreground">{f.role}</span>
        {f.isTechnical && (
          <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
            technical
          </Badge>
        )}
      </div>
      {f.bio && <p className="mt-1 text-sm text-muted-foreground">{f.bio}</p>}
      {f.facts.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {f.facts.map((x, i) => {
            const Icon = x.kind === "education" ? GraduationCap : Briefcase;
            const y = years(x.startYear, x.endYear);
            return (
              <li key={i} className="flex items-start gap-1.5 text-sm">
                <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <span>
                  {x.org}
                  {x.title && <span className="text-muted-foreground"> · {x.title}</span>}
                  {y && <span className="text-muted-foreground"> · {y}</span>}{" "}
                  {x.sourceUrl && <SourceLink url={x.sourceUrl} label={hostOf(x.sourceUrl)} />}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">No past roles or education published on the pages we read.</p>
      )}
      <div className="mt-2 flex flex-wrap gap-3">
        <SourceLink url={f.publicUrls.company_page!} label="Named on" title="The page that names this founder" />
        {extra.map(([k, u]) => (
          <SourceLink key={k} url={u} label={k === "x" ? "X" : k} />
        ))}
      </div>
    </div>
  );
}

function Chips({ ids, labels, max = 4, className }: { ids: string[]; labels: Record<string, string>; max?: number; className?: string }) {
  const shown = ids.slice(0, max);
  return (
    <div className="flex flex-wrap gap-1">
      {shown.map((id) => (
        <Badge key={id} variant="outline" className={cn("font-normal", className)}>
          {labels[id] ?? id}
        </Badge>
      ))}
      {ids.length > max && (
        <span className="text-xs text-muted-foreground" title={ids.slice(max).map((id) => labels[id] ?? id).join(", ")}>
          +{ids.length - max}
        </span>
      )}
      {ids.length === 0 && <span className="text-xs text-muted-foreground">—</span>}
    </div>
  );
}

export function StartupTable({ startups, labels }: { startups: ExplorerStartup[]; labels: Labels }) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return startups;
    return startups.filter((s) =>
      [
        s.name,
        s.oneLiner ?? "",
        labels.city[s.city ?? ""] ?? "",
        ...s.sectors.map((x) => labels.sector[x] ?? x),
        ...s.techStack.map((x) => labels.skill[x] ?? x),
        ...s.founders.flatMap((f) => [f.fullName, ...f.facts.map((x) => x.org)]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [q, startups, labels]);

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-3">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search startups, founders, colleges, stack…"
          className="pl-8"
          aria-label="Search the database"
        />
      </div>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead>Startup</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead>Sectors</TableHead>
              <TableHead>Stack</TableHead>
              <TableHead className="text-right">Founders</TableHead>
              <TableHead>Sources</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((s) => {
              const isOpen = open.has(s.id);
              return (
                <Fragment key={s.id}>
                  <TableRow className="cursor-pointer" onClick={() => toggle(s.id)} data-state={isOpen ? "selected" : undefined}>
                    <TableCell>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? "Hide" : "Show"} founders of ${s.name}`}
                        className="rounded p-0.5 hover:bg-muted"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggle(s.id);
                        }}
                      >
                        <ChevronRight className={cn("size-4 transition-transform", isOpen && "rotate-90")} />
                      </button>
                    </TableCell>
                    <TableCell className="max-w-72 whitespace-normal">
                      <div className="font-medium">{s.name}</div>
                      <div className="line-clamp-1 text-xs text-muted-foreground">{s.oneLiner}</div>
                    </TableCell>
                    <TableCell>
                      {labels.city[s.city ?? ""] ?? s.city}
                      {s.remoteOk && <span className="text-xs text-muted-foreground"> · remote</span>}
                    </TableCell>
                    <TableCell>
                      {s.stage ? (
                        <span title={s.stageBasis ?? undefined} className="underline decoration-dotted underline-offset-2">
                          {labels.stage[s.stage] ?? s.stage}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground" title="No public page we read names the round">
                          unknown
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <Chips ids={s.sectors} labels={labels.sector} max={2} />
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <Chips ids={s.techStack} labels={labels.skill} max={3} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{s.founders.length}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
                        {s.sources.map((src) => (
                          <SourceLink key={src.url} url={src.url} label={SOURCE_LABEL[src.kind]} title={src.note ?? src.url} />
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                  {isOpen && (
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableCell />
                      <TableCell colSpan={7} className="whitespace-normal py-4">
                        <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                          <a href={s.website} target="_blank" rel="noreferrer" className="font-medium underline-offset-2 hover:underline">
                            {s.domain}
                          </a>
                          {s.foundedYear && <span className="text-muted-foreground">Founded {s.foundedYear}</span>}
                          {s.teamSize && <span className="text-muted-foreground">{s.teamSize} people</span>}
                          {s.stageBasis && <span className="text-muted-foreground">Stage: {s.stageBasis}</span>}
                          {s.verifiedAt && <span className="text-muted-foreground">Verified {s.verifiedAt}</span>}
                        </div>
                        {s.hiringSignal && (
                          <p className="mb-1 text-sm">
                            <span className="text-muted-foreground">Hiring: </span>
                            {s.hiringSignal}
                          </p>
                        )}
                        {s.whyMe && (
                          <p className="mb-3 text-sm">
                            <span className="text-muted-foreground">Why it&apos;s on the list: </span>
                            {s.whyMe}
                          </p>
                        )}
                        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                          {s.founders.map((f) => (
                            <FounderCard key={f.id} f={f} />
                          ))}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                  No startups match “{q}”.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
