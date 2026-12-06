"use client";

// Card detail for one outreach row: status, quick actions (Mark sent, Log
// reply, Log follow-up, Book meeting, Close, No response), next step + date,
// notes, a timeline note box and the event timeline. Nothing here emails a
// founder: "Mark sent" records an email you sent from your own mailbox.
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlarmClock,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  FileText,
  LoaderCircle,
  MailCheck,
  MessageSquareReply,
  Repeat,
  Send,
  ShieldCheck,
  StickyNote,
  UserRound,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { EVENT_LABEL, STATUS_LABEL } from "@/lib/outreach/labels";
import type { OutreachEventType, OutreachStatus, SettableStatus } from "@/lib/outreach/status";
import type { OutreachDetail, OutreachEventDTO, OutreachItem } from "@/lib/outreach/types";
import { cn } from "@/lib/utils";
import { fetchOutreachDetail, patchOutreach, postOutreachEvent, type OutreachEventInput } from "./api";
import { formatDate, formatDay, formatWhen } from "./format";
import { OutreachStatusBadge } from "./status-badge";

type QuickAction = {
  type: OutreachEventInput["type"];
  to: SettableStatus;
  label: string;
  icon: LucideIcon;
  title: string;
  description: string;
  confirm: string;
  placeholder: string;
};

const QUICK_ACTIONS: QuickAction[] = [
  {
    type: "marked_sent",
    to: "sent",
    label: "Mark sent",
    icon: Send,
    title: "Mark as sent",
    description:
      "Do this after you sent the email yourself, from your own mailbox. Common Ground never emails founders; this only records what you did and starts the 5-day follow-up clock.",
    confirm: "I sent this from my own mailbox",
    placeholder: "Optional: which address you used, any change you made",
  },
  {
    type: "replied",
    to: "replied",
    label: "Log reply",
    icon: MessageSquareReply,
    title: "Log a reply",
    description: "The founder replied. Note what they said so the next step is clear.",
    confirm: "Log reply",
    placeholder: "e.g. Asked for my GitHub and a time on Thursday",
  },
  {
    type: "followed_up",
    to: "followed_up",
    label: "Log follow-up",
    icon: Repeat,
    title: "Log a follow-up",
    description: "You sent a follow-up from your own mailbox. Common Ground does not send it for you.",
    confirm: "Log follow-up",
    placeholder: "Optional: what you added",
  },
  {
    type: "meeting_booked",
    to: "meeting_booked",
    label: "Book meeting",
    icon: CalendarCheck,
    title: "Meeting booked",
    description: "Record the call. Add the date as the next step so it shows on the board.",
    confirm: "Save meeting",
    placeholder: "e.g. 15-min intro call, Tue 10 Dec, 11 AM",
  },
  {
    type: "closed",
    to: "closed",
    label: "Close",
    icon: CheckCircle2,
    title: "Close this thread",
    description: "Finished: it worked out, or it is not a fit.",
    confirm: "Close",
    placeholder: "Optional: what happened",
  },
  {
    type: "no_response",
    to: "no_response",
    label: "No response",
    icon: XCircle,
    title: "No response",
    description: "No reply after your follow-up. You can still log a late reply later.",
    confirm: "Mark no response",
    placeholder: "Optional note",
  },
];

const EVENT_ICON: Record<OutreachEventType, LucideIcon> = {
  drafted: FileText,
  edited: FileText,
  test_sent: MailCheck,
  marked_sent: Send,
  replied: MessageSquareReply,
  followed_up: Repeat,
  meeting_booked: CalendarCheck,
  closed: CheckCircle2,
  no_response: XCircle,
  note: StickyNote,
  next_step: AlarmClock,
};

function str(v: unknown): string | null {
  return typeof v === "string" && v ? v : null;
}

function EventBody({ e }: { e: OutreachEventDTO }) {
  const p = e.payload;
  const lines: React.ReactNode[] = [];
  const from = str(p.from);
  const to = str(p.to);
  if (from && to) lines.push(`${STATUS_LABEL[from as OutreachStatus] ?? from} → ${STATUS_LABEL[to as OutreachStatus] ?? to}`);
  if (e.type === "closed" && p.outcome) lines.push(p.outcome === "won" ? "Outcome: won" : "Outcome: no fit");
  if (e.type === "note" && p.field === "notes") lines.push(str(p.text) ? "Notes updated" : "Notes cleared");
  if (e.type === "next_step") {
    lines.push(str(p.nextStep) || str(p.nextStepOn) ? `${str(p.nextStep) ?? "Next step"}${str(p.nextStepOn) ? `, by ${formatDate(str(p.nextStepOn)!)}` : ""}` : "Next step cleared");
  }
  if (e.type === "edited" && Array.isArray(p.fields)) lines.push(`Changed ${p.fields.join(" and ")}`);
  if (e.type === "drafted") lines.push(`${p.regenerated ? "Regenerated" : "Written"} from ${p.factsUsed ?? 0} facts (${str(p.generator) ?? "template"})`);
  if (e.type === "test_sent") {
    lines.push(`To ${str(p.recipient) ?? "you"} via ${str(p.transport) ?? "?"}`);
    if (str(p.previewUrl))
      lines.push(
        <a key="preview" href={str(p.previewUrl)!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
          Open preview <ExternalLink className="size-3" />
        </a>,
      );
  }
  const text = str(p.text);
  return (
    <div className="text-xs text-muted-foreground">
      {lines.map((l, i) => (
        <div key={i}>{l}</div>
      ))}
      {text && !(e.type === "note" && p.field === "notes") && <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{text}</p>}
    </div>
  );
}

function Timeline({ events }: { events: OutreachEventDTO[] }) {
  return (
    <ol className="space-y-3" data-slot="timeline">
      {events.map((e) => {
        const Icon = EVENT_ICON[e.type as OutreachEventType] ?? StickyNote;
        return (
          <li key={e.id} className="flex gap-3">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border bg-background">
              <Icon className="size-3.5 text-muted-foreground" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="text-sm font-medium">{EVENT_LABEL[e.type as OutreachEventType] ?? e.type}</span>
                <time className="text-xs text-muted-foreground" dateTime={e.at}>
                  {formatWhen(e.at)}
                </time>
              </div>
              <EventBody e={e} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function ActionDialog({ action, onClose, onDone }: { action: QuickAction | null; onClose: () => void; onDone: (input: OutreachEventInput) => Promise<void> }) {
  const [text, setText] = useState("");
  const [outcome, setOutcome] = useState<"won" | "no_fit">("no_fit");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!action) return;
    setBusy(true);
    try {
      await onDone({ type: action.type, ...(text.trim() ? { text: text.trim() } : {}), ...(action.type === "closed" ? { outcome } : {}) });
      setText("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={Boolean(action)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {action && (
          <>
            <DialogHeader>
              <DialogTitle>{action.title}</DialogTitle>
              <DialogDescription>{action.description}</DialogDescription>
            </DialogHeader>
            {action.type === "closed" && (
              <div className="space-y-1.5">
                <Label>Outcome</Label>
                <Select value={outcome} onValueChange={(v) => setOutcome(v as "won" | "no_fit")}>
                  <SelectTrigger className="w-48" aria-label="Outcome">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="won">Won (offer, trial, intro)</SelectItem>
                    <SelectItem value="no_fit">No fit</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="action-note">Note</Label>
              <Textarea id="action-note" value={text} onChange={(e) => setText(e.target.value)} placeholder={action.placeholder} rows={3} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button onClick={submit} disabled={busy}>
                {busy && <LoaderCircle className="animate-spin" />}
                {action.confirm}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function StatusSelect({ item, onChange, className }: { item: OutreachItem; onChange: (to: SettableStatus) => void; className?: string }) {
  return (
    <Select value={item.status} onValueChange={(v) => v !== item.status && onChange(v as SettableStatus)}>
      <SelectTrigger size="sm" className={cn("h-7 w-full text-xs", className)} aria-label={`Status for ${item.person.fullName}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={item.status}>{STATUS_LABEL[item.status]}</SelectItem>
        {item.allowedNext.map((s) => (
          <SelectItem key={s} value={s}>
            {s === "sent" ? "Sent (from my own mailbox)" : STATUS_LABEL[s]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function FollowUpCallout({ item }: { item: OutreachItem }) {
  if (item.status === "follow_up_due" && item.followUpDueOn)
    return (
      <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        No reply since {item.sentAt ? formatDay(item.sentAt) : "you sent it"}. A follow-up was due on {formatDay(item.followUpDueOn)}: send a short one from your mailbox,
        then log it here.
      </p>
    );
  if (item.status === "sent" && item.followUpDueOn)
    return <p className="text-xs text-muted-foreground">If there is no reply, this shows as follow-up due on {formatDay(item.followUpDueOn)}.</p>;
  return null;
}

function DetailBody({ detail, onDetail }: { detail: OutreachDetail; onDetail: (d: OutreachDetail, message?: string) => void }) {
  const { item, events } = detail;
  const [notes, setNotes] = useState(item.notes ?? "");
  const [nextStep, setNextStep] = useState(item.nextStep ?? "");
  const [nextStepOn, setNextStepOn] = useState(item.nextStepOn ?? "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [action, setAction] = useState<QuickAction | null>(null);

  async function run(key: string, fn: () => Promise<OutreachDetail>, message: string) {
    setBusy(key);
    try {
      onDetail(await fn(), message);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
      return false;
    } finally {
      setBusy(null);
    }
  }

  const notesDirty = notes.trim() !== (item.notes ?? "");
  const stepDirty = nextStep.trim() !== (item.nextStep ?? "") || nextStepOn !== (item.nextStepOn ?? "");

  return (
    <div className="space-y-5 p-6 pt-10">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">{item.person.fullName}</h2>
          <OutreachStatusBadge status={item.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          {[item.person.role, item.startup.name].filter(Boolean).join(" · ")}
          {item.rank && <span> · rank #{item.rank}</span>}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button asChild variant="outline" size="sm">
            <Link href={`/drafts?person=${item.personId}`}>
              <FileText /> Open draft
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/people/${item.personId}`}>
              <UserRound /> Profile
            </Link>
          </Button>
        </div>
      </div>

      <p className="flex gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground" data-slot="never-emails">
        <ShieldCheck className="size-4 shrink-0 text-emerald-600" aria-hidden />
        Common Ground never emails founders. Test sends go only to you; &ldquo;Mark sent&rdquo; records an email you sent yourself, from your own mailbox.
      </p>

      <FollowUpCallout item={item} />

      <section className="space-y-2">
        <h3 className="text-sm font-medium">Status</h3>
        <StatusSelect
          item={item}
          className="h-8 w-60 text-sm"
          onChange={(to) => run("status", () => patchOutreach(item.id, { status: to }), `Moved to ${STATUS_LABEL[to]}`)}
        />
        <div className="flex flex-wrap gap-2" data-slot="quick-actions">
          {QUICK_ACTIONS.map((a) => {
            const enabled = item.allowedNext.includes(a.to);
            return (
              <Button key={a.type} variant={a.type === "marked_sent" && enabled ? "default" : "outline"} size="sm" disabled={!enabled} onClick={() => setAction(a)}>
                <a.icon /> {a.label}
              </Button>
            );
          })}
        </div>
      </section>

      <Separator />

      <section className="space-y-2">
        <h3 className="text-sm font-medium">Next step</h3>
        <div className="flex flex-wrap gap-2">
          <Input value={nextStep} onChange={(e) => setNextStep(e.target.value)} placeholder="e.g. Send a follow-up with my GitHub" className="min-w-0 flex-1" maxLength={200} aria-label="Next step" />
          <Input type="date" value={nextStepOn} onChange={(e) => setNextStepOn(e.target.value)} className="w-40" aria-label="Next step date" />
        </div>
        {item.overdue && item.nextStepOn && <p className="text-xs font-medium text-red-600">Overdue since {formatDate(item.nextStepOn)}</p>}
        <div className="flex gap-2">
          <Button
            size="sm"
            disabled={!stepDirty || busy === "step"}
            onClick={() => run("step", () => patchOutreach(item.id, { nextStep: nextStep.trim() || null, nextStepOn: nextStepOn || null }), "Next step saved")}
          >
            {busy === "step" && <LoaderCircle className="animate-spin" />} Save next step
          </Button>
          {(item.nextStep || item.nextStepOn) && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy === "step"}
              onClick={async () => {
                if (await run("step", () => patchOutreach(item.id, { nextStep: null, nextStepOn: null }), "Next step cleared")) {
                  setNextStep("");
                  setNextStepOn("");
                }
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">Notes</h3>
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} placeholder="Anything worth remembering about this founder or thread" aria-label="Notes" />
        <Button size="sm" disabled={!notesDirty || busy === "notes"} onClick={() => run("notes", () => patchOutreach(item.id, { notes: notes.trim() || null }), "Notes saved")}>
          {busy === "notes" && <LoaderCircle className="animate-spin" />} Save notes
        </Button>
      </section>

      <Separator />

      <section className="space-y-3">
        <h3 className="text-sm font-medium">Timeline</h3>
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!note.trim()) return;
            if (await run("note", () => postOutreachEvent(item.id, { type: "note", text: note.trim() }), "Note added")) setNote("");
          }}
        >
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note to the timeline" className="flex-1" maxLength={2000} aria-label="Timeline note" />
          <Button type="submit" size="sm" variant="outline" disabled={!note.trim() || busy === "note"}>
            Add
          </Button>
        </form>
        <Timeline events={events} />
      </section>

      <ActionDialog
        action={action}
        onClose={() => setAction(null)}
        onDone={async (input) => {
          const label = QUICK_ACTIONS.find((a) => a.type === input.type)?.label ?? "Saved";
          if (await run("action", () => postOutreachEvent(item.id, input), label === "Mark sent" ? "Marked sent" : `${label}: saved`)) setAction(null);
        }}
      />
    </div>
  );
}

export function OutreachSheet({
  id,
  version,
  onClose,
  onChanged,
}: {
  id: string | null;
  /** Bumped by the board after it changes this row (e.g. a status dropdown), so the sheet reloads. */
  version: number;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [detail, setDetail] = useState<OutreachDetail | null>(null);

  useEffect(() => {
    if (!id) return;
    let live = true;
    fetchOutreachDetail(id)
      .then((d) => live && setDetail(d))
      .catch((e: unknown) => toast.error(e instanceof Error ? e.message : "Could not load"));
    return () => {
      live = false;
    };
  }, [id, version]);

  const ready = detail && detail.item.id === id;
  return (
    <Sheet open={Boolean(id)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="sr-only">
          <SheetTitle>{ready ? detail.item.person.fullName : "Outreach"}</SheetTitle>
          <SheetDescription>Status, next step, notes and timeline.</SheetDescription>
        </SheetHeader>
        {ready ? (
          <DetailBody
            key={detail.item.id}
            detail={detail}
            onDetail={(d, message) => {
              setDetail(d);
              if (message) toast.success(message);
              onChanged();
            }}
          />
        ) : (
          <div className="space-y-3 p-6 pt-10">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-64" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
