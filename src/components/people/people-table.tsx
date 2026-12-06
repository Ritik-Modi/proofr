"use client";

// /people: the ranked table (Rank, Person, Role, Company, City, Connection,
// Score) with filters in the URL, and a right-side sheet with the profile.
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { LoaderCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cityName, sectorName, stageName } from "@/lib/match";
import type { MatchFilters, MatchesResponse, PersonDetail } from "@/lib/people/types";
import { OutreachStatusBadge } from "@/components/pipeline/status-badge";
import { EvidenceChip, ScoreBar } from "./evidence";
import { PersonProfile } from "./person-profile";

const ALL = "all";

function FilterSelect({
  label,
  value,
  options,
  name,
  onChange,
}: {
  label: string;
  value: string | undefined;
  options: string[];
  name: (id: string) => string;
  onChange: (v: string | undefined) => void;
}) {
  return (
    <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
      <SelectTrigger className="w-40" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>All {label.toLowerCase()}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {name(o)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ProfileSheet({ personId, onClose }: { personId: string | null; onClose: () => void }) {
  const [detail, setDetail] = useState<PersonDetail | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);

  useEffect(() => {
    if (!personId) return;
    let live = true;
    fetch(`/api/people/${personId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Could not load");
        return (await res.json()) as PersonDetail;
      })
      .then((d) => {
        if (live) {
          setDetail(d);
          setLoadedId(personId);
        }
      })
      .catch((e: unknown) => toast.error(e instanceof Error ? e.message : "Could not load the profile"));
    return () => {
      live = false;
    };
  }, [personId]);

  const ready = detail && loadedId === personId;
  return (
    <Sheet open={Boolean(personId)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader className="sr-only">
          <SheetTitle>{ready ? detail.person.fullName : "Founder profile"}</SheetTitle>
          <SheetDescription>Experience, company and what you have in common.</SheetDescription>
        </SheetHeader>
        <div className="p-6 pt-10">
          {ready ? (
            <PersonProfile detail={detail} showOpenLink />
          ) : (
            <div className="space-y-3">
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-4 w-64" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function PeopleTable({ data }: { data: MatchesResponse }) {
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [recomputing, setRecomputing] = useState(false);
  const { filters, options, items } = data;
  const filtered = Object.keys(filters).length > 0;

  function setFilters(next: MatchFilters) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v !== undefined) qs.set(k, v === true ? "1" : String(v));
    startTransition(() => router.push(qs.size ? `/people?${qs}` : "/people", { scroll: false }));
  }

  async function recompute() {
    setRecomputing(true);
    try {
      const res = await fetch("/api/matches/compute", { method: "POST" });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const { count } = (await res.json()) as { count: number };
      toast.success(`Ranked ${count} founders`);
      startTransition(() => router.refresh());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not recompute");
    } finally {
      setRecomputing(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect label="Sectors" value={filters.sector} options={options.sectors} name={sectorName} onChange={(sector) => setFilters({ ...filters, sector })} />
        <FilterSelect label="Stages" value={filters.stage} options={options.stages} name={stageName} onChange={(stage) => setFilters({ ...filters, stage: stage as MatchFilters["stage"] })} />
        <FilterSelect label="Cities" value={filters.city} options={options.cities} name={cityName} onChange={(city) => setFilters({ ...filters, city })} />
        <Button
          variant={filters.technical ? "default" : "outline"}
          aria-pressed={Boolean(filters.technical)}
          onClick={() => setFilters({ ...filters, technical: filters.technical ? undefined : true })}
        >
          Technical founders only
        </Button>
        {filtered && (
          <Button variant="ghost" onClick={() => setFilters({})}>
            Clear filters
          </Button>
        )}
        <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          {pending && <LoaderCircle className="size-3.5 animate-spin" aria-label="Loading" />}
          {data.computedAt && <span>Ranked {new Date(data.computedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>}
          <Button variant="outline" size="sm" onClick={recompute} disabled={recomputing}>
            <RefreshCw className={recomputing ? "animate-spin" : undefined} /> Recompute
          </Button>
        </div>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12 text-right">Rank</TableHead>
              <TableHead>Person</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>City</TableHead>
              <TableHead className="w-[34%] min-w-72">Connection</TableHead>
              <TableHead className="w-28">Score</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((m) => (
              <TableRow
                key={m.personId}
                className="cursor-pointer"
                data-state={openId === m.personId ? "selected" : undefined}
                onClick={() => setOpenId(m.personId)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpenId(m.personId))}
                tabIndex={0}
                aria-label={`Open ${m.person.fullName}`}
              >
                <TableCell className="text-right tabular-nums text-muted-foreground">{m.rank}</TableCell>
                <TableCell className="font-medium">
                  {m.person.fullName}
                  {m.person.isTechnical && (
                    <Badge variant="outline" className="ml-1.5 h-4 px-1.5 text-[10px]">
                      tech
                    </Badge>
                  )}
                  {m.outreachStatus && (
                    <div className="mt-1">
                      <OutreachStatusBadge status={m.outreachStatus} className="h-4 px-1.5 text-[10px]" />
                    </div>
                  )}
                </TableCell>
                <TableCell className="max-w-40 whitespace-normal text-muted-foreground">{m.person.role}</TableCell>
                <TableCell>
                  <div>{m.startup.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {[m.startup.stage && stageName(m.startup.stage), m.startup.sectors[0] && sectorName(m.startup.sectors[0])].filter(Boolean).join(" · ")}
                  </div>
                </TableCell>
                <TableCell>{m.startup.city ? cityName(m.startup.city) : "–"}</TableCell>
                <TableCell className="whitespace-normal">
                  <div className="flex flex-wrap gap-1">
                    {m.reasonEvidence.map((e, i) => (
                      <EvidenceChip key={i} e={e} />
                    ))}
                  </div>
                  <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">{m.reason}</div>
                </TableCell>
                <TableCell>
                  <ScoreBar score={m.score} />
                </TableCell>
              </TableRow>
            ))}
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  No founders match these filters.{" "}
                  <button type="button" className="underline" onClick={() => setFilters({})}>
                    Clear filters
                  </button>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <ProfileSheet personId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
