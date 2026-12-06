"use client";

// /pipeline: a kanban board (one column per status, a status dropdown on each
// card, drag a card to an allowed column) with a table toggle, and a detail
// sheet per card. Statuses and allowed moves come from lib/outreach/status.
import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Columns3, ShieldCheck, Table2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OUTREACH_STATUSES } from "@/db/schema";
import { EVENT_LABEL, STATUS_LABEL } from "@/lib/outreach/labels";
import type { OutreachEventType, OutreachStatus, SettableStatus } from "@/lib/outreach/status";
import type { OutreachItem, OutreachListResponse } from "@/lib/outreach/types";
import { cn } from "@/lib/utils";
import { fetchOutreach, patchOutreach } from "./api";
import { formatDate, formatDay, formatWhen } from "./format";
import { OutreachSheet, StatusSelect } from "./outreach-sheet";
import { OutreachStatusBadge, STATUS_DOT } from "./status-badge";

function LastEvent({ item }: { item: OutreachItem }) {
  const e = item.lastEvent;
  if (!e) return <span className="text-muted-foreground">–</span>;
  return (
    <span className="text-muted-foreground">
      {EVENT_LABEL[e.type as OutreachEventType] ?? e.type} · {formatWhen(e.at)}
      {e.detail && <span className="block truncate text-foreground/80">{e.detail}</span>}
    </span>
  );
}

function NextStep({ item }: { item: OutreachItem }) {
  if (item.nextStep || item.nextStepOn)
    return (
      <span className={cn("flex items-start gap-1", item.overdue ? "font-medium text-red-600" : "text-foreground")} data-overdue={item.overdue || undefined}>
        {item.overdue && <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-label="Overdue" />}
        <span>
          {item.nextStep ?? "Next step"}
          {item.nextStepOn && <span className={item.overdue ? undefined : "text-muted-foreground"}> · {formatDate(item.nextStepOn)}</span>}
        </span>
      </span>
    );
  if (item.status === "follow_up_due" && item.followUpDueOn)
    return <span className="font-medium text-amber-700">Follow up (due {formatDay(item.followUpDueOn)})</span>;
  return null;
}

function BoardCard({
  item,
  onOpen,
  onMove,
  onDragStart,
  onDragEnd,
}: {
  item: OutreachItem;
  onOpen: () => void;
  onMove: (to: SettableStatus) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", item.id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && e.target === e.currentTarget && (e.preventDefault(), onOpen())}
      aria-label={`Open ${item.person.fullName}`}
      data-slot="pipeline-card"
      className={cn(
        "cursor-pointer space-y-2 rounded-lg border bg-card p-3 text-xs shadow-xs transition-colors hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        item.overdue && "border-red-300",
        item.status === "follow_up_due" && "border-amber-300 bg-amber-50/40",
      )}
    >
      <div>
        <div className="text-sm font-medium">{item.person.fullName}</div>
        <div className="truncate text-muted-foreground">{[item.person.role, item.startup.name].filter(Boolean).join(" · ")}</div>
      </div>
      <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
        <StatusSelect item={item} onChange={onMove} />
      </div>
      <LastEvent item={item} />
      <NextStep item={item} />
    </div>
  );
}

export function PipelineBoard({ initial }: { initial: OutreachListResponse }) {
  const [data, setData] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [dragging, setDragging] = useState<OutreachItem | null>(null);
  const [dropTarget, setDropTarget] = useState<OutreachStatus | null>(null);
  const { items, counts } = data;

  async function refresh() {
    try {
      setData(await fetchOutreach());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not refresh");
    }
  }

  async function move(item: OutreachItem, to: SettableStatus) {
    try {
      await patchOutreach(item.id, { status: to });
      toast.success(`${item.person.fullName}: ${STATUS_LABEL[to]}`);
      await refresh();
      setVersion((v) => v + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not move");
    }
  }

  if (!items.length) {
    return (
      <Card className="max-w-xl border-dashed">
        <CardContent className="flex flex-col items-start gap-3 py-6">
          <Columns3 className="size-6 text-muted-foreground" aria-hidden />
          <div>
            <p className="font-medium">No outreach yet</p>
            <p className="text-sm text-muted-foreground">
              Pick founders on People and draft an email. Each draft starts a card here, and you track what happened after you send it from your own mailbox.
            </p>
          </div>
          <Button asChild>
            <Link href="/people">
              Go to People <ArrowRight />
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const overdue = items.filter((i) => i.overdue).length;
  const due = counts.follow_up_due;

  return (
    <Tabs defaultValue="board" className="gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <TabsList>
          <TabsTrigger value="board">
            <Columns3 /> Board
          </TabsTrigger>
          <TabsTrigger value="table">
            <Table2 /> Table
          </TabsTrigger>
        </TabsList>
        <div className="flex flex-wrap gap-1.5 text-xs" data-slot="status-counts">
          {OUTREACH_STATUSES.filter((s) => counts[s] > 0).map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5">
              <span className={cn("size-1.5 rounded-full", STATUS_DOT[s])} aria-hidden />
              {STATUS_LABEL[s]} <span className="tabular-nums font-medium">{counts[s]}</span>
            </span>
          ))}
          {due > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900">{due} follow-up{due > 1 ? "s" : ""} due</span>}
          {overdue > 0 && <span className="rounded-full bg-red-100 px-2 py-0.5 font-medium text-red-700">{overdue} overdue next step{overdue > 1 ? "s" : ""}</span>}
        </div>
      </div>

      <p className="flex items-center gap-2 text-xs text-muted-foreground" data-slot="never-emails">
        <ShieldCheck className="size-4 shrink-0 text-emerald-600" aria-hidden />
        Nothing is ever emailed to founders from this tool. &ldquo;Mark sent&rdquo; records an email you sent yourself, from your own mailbox. A sent email with no reply after{" "}
        {data.followUpDays} days shows as follow-up due.
      </p>

      <TabsContent value="board">
        <div className="flex gap-3 overflow-x-auto pb-3" data-slot="pipeline-board">
          {OUTREACH_STATUSES.map((status) => {
            const col = items.filter((i) => i.status === status);
            const canDrop = dragging ? dragging.status !== status && dragging.allowedNext.includes(status as SettableStatus) : false;
            return (
              <section
                key={status}
                aria-label={`${STATUS_LABEL[status]} (${counts[status]})`}
                className={cn(
                  "flex w-60 shrink-0 flex-col gap-2 rounded-xl bg-muted/50 p-2 transition-opacity",
                  dragging && !canDrop && dragging.status !== status && "opacity-50",
                  dropTarget === status && canDrop && "ring-2 ring-primary",
                )}
                onDragOver={(e) => {
                  if (!canDrop) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dropTarget !== status) setDropTarget(status);
                }}
                onDragLeave={() => dropTarget === status && setDropTarget(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  const item = dragging;
                  setDragging(null);
                  setDropTarget(null);
                  if (item && canDrop) void move(item, status as SettableStatus);
                }}
              >
                <header className="flex items-center gap-2 px-1 pt-1 text-xs font-medium">
                  <span className={cn("size-2 rounded-full", STATUS_DOT[status])} aria-hidden />
                  {STATUS_LABEL[status]}
                  <span className="ml-auto tabular-nums text-muted-foreground">{counts[status]}</span>
                </header>
                {col.map((item) => (
                  <BoardCard
                    key={item.id}
                    item={item}
                    onOpen={() => setOpenId(item.id)}
                    onMove={(to) => move(item, to)}
                    onDragStart={() => setDragging(item)}
                    onDragEnd={() => {
                      setDragging(null);
                      setDropTarget(null);
                    }}
                  />
                ))}
                {!col.length && <p className="rounded-lg border border-dashed px-2 py-4 text-center text-xs text-muted-foreground">Empty</p>}
              </section>
            );
          })}
        </div>
      </TabsContent>

      <TabsContent value="table">
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Person</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last event</TableHead>
                <TableHead>Next step</TableHead>
                <TableHead>Next-step date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow
                  key={item.id}
                  className={cn("cursor-pointer", item.overdue && "bg-red-50/60")}
                  data-state={openId === item.id ? "selected" : undefined}
                  onClick={() => setOpenId(item.id)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpenId(item.id))}
                  tabIndex={0}
                  aria-label={`Open ${item.person.fullName}`}
                >
                  <TableCell className="font-medium">
                    {item.person.fullName}
                    <div className="text-xs font-normal text-muted-foreground">{item.person.role}</div>
                  </TableCell>
                  <TableCell>{item.startup.name}</TableCell>
                  <TableCell>
                    <OutreachStatusBadge status={item.status} />
                  </TableCell>
                  <TableCell className="max-w-64 text-xs whitespace-normal">
                    <LastEvent item={item} />
                  </TableCell>
                  <TableCell className="max-w-64 text-xs whitespace-normal">
                    <NextStep item={item} />
                  </TableCell>
                  <TableCell className={cn("text-xs tabular-nums", item.overdue && "font-medium text-red-600")}>
                    {item.nextStepOn ? formatDate(item.nextStepOn) : item.status === "follow_up_due" && item.followUpDueOn ? formatDay(item.followUpDueOn) : "–"}
                    {item.overdue && <span className="ml-1">(overdue)</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </TabsContent>

      <OutreachSheet id={openId} version={version} onClose={() => setOpenId(null)} onChanged={refresh} />
    </Tabs>
  );
}
