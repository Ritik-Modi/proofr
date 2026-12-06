"use client";

// /drafts: three panes. Left: the founders you drafted for. Middle: subject
// and body editor with Save, Regenerate and "Send test to me" (the recipient
// is locked to TEST_RECIPIENT and shown). Right: a compact profile and the
// "Facts used" checklist. Keys: j/k move between drafts, Cmd/Ctrl+Enter sends
// a test, Cmd/Ctrl+S saves.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink, LoaderCircle, Lock, MailCheck, RefreshCw, Save, Send, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { DraftDTO, DraftsResponse, TestSendState } from "@/lib/drafts/types";
import { cn } from "@/lib/utils";
import { OutreachStatusBadge } from "@/components/pipeline/status-badge";
import { createDrafts, saveDraft, sendTest } from "./api";
import { DraftProfile, FactsUsed } from "./facts-used";

const MAX_WORDS = 120;
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

function StatusBadge({ draft }: { draft: DraftDTO }) {
  const status = draft.outreach?.status ?? "drafted";
  return (
    <span className="flex gap-1">
      <OutreachStatusBadge status={status} />
      {draft.edited && (
        <Badge variant="outline" className="font-normal">
          edited
        </Badge>
      )}
    </span>
  );
}

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return Boolean(el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable));
}

function RecipientLine({ testSend }: { testSend: TestSendState }) {
  if (!testSend.enabled) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900" data-slot="test-send-disabled">
        <p className="font-medium">Test send disabled</p>
        <p>{testSend.reason}</p>
        <p className="mt-1 text-xs">Set it in your local .env and restart the server. Drafts still save; nothing is ever sent to a founder.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border bg-muted/40 px-3 py-2 text-sm" data-slot="locked-recipient">
      <Lock className="size-3.5 text-muted-foreground" aria-hidden />
      <span className="text-muted-foreground">To</span>
      <span className="font-medium">{testSend.recipient}</span>
      <span className="text-xs text-muted-foreground">
        · test send goes to you, not the founder · via {testSend.transport}
        {testSend.defaultRecipient && " (Ethereal never delivers; open the preview link)"} · {testSend.sentToday}/{testSend.limit} today
      </span>
    </div>
  );
}

type EditorProps = {
  draft: DraftDTO;
  testSend: TestSendState;
  onSaved: (d: DraftDTO) => void;
  onSent: (d: DraftDTO, sentToday: number) => void;
  onRegenerate: () => void;
  regenerating: boolean;
  onDirtyChange: (dirty: boolean) => void;
};

/** Keyed by draft id + updatedAt, so its local state resets when the stored draft changes. */
function DraftEditor({ draft, testSend, onSaved, onSent, onRegenerate, regenerating, onDirtyChange }: EditorProps) {
  const [subject, setSubject] = useState(draft.subject);
  const [body, setBody] = useState(draft.body);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const dirty = subject !== draft.subject || body !== draft.body;
  const count = words(body);

  const edit = (next: { subject?: string; body?: string }) => {
    const s = next.subject ?? subject;
    const b = next.body ?? body;
    if (next.subject !== undefined) setSubject(s);
    if (next.body !== undefined) setBody(b);
    onDirtyChange(s !== draft.subject || b !== draft.body);
  };

  const save = useCallback(async (): Promise<DraftDTO | null> => {
    if (!subject.trim() || !body.trim()) {
      toast.error("Subject and body can't be empty.");
      return null;
    }
    setSaving(true);
    try {
      const saved = await saveDraft(draft.id, { subject, body });
      onDirtyChange(false);
      return saved;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save the draft.");
      return null;
    } finally {
      setSaving(false);
    }
  }, [body, draft.id, onDirtyChange, subject]);

  const onSave = useCallback(async () => {
    const saved = await save();
    if (saved) {
      toast.success("Draft saved.");
      onSaved(saved);
    }
  }, [onSaved, save]);

  const onSend = useCallback(async () => {
    if (!testSend.enabled || sending) return;
    if (dirty && !(await save())) return;
    setSending(true);
    try {
      const { draft: updated, send } = await sendTest(draft.id);
      toast.success(`Test sent to ${send.recipient}`, {
        description: send.previewUrl ? "Open the preview to see it as the founder would." : `Message id ${send.messageId}`,
        action: send.previewUrl ? { label: "Open preview", onClick: () => window.open(send.previewUrl!, "_blank", "noreferrer") } : undefined,
      });
      onSent(updated, send.sentToday);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Test send failed.");
    } finally {
      setSending(false);
    }
  }, [dirty, draft.id, onSent, save, sending, testSend.enabled]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key === "Enter") {
        e.preventDefault();
        void onSend();
      } else if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        void onSave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSave, onSend]);

  return (
    <div className="space-y-3">
      <RecipientLine testSend={testSend} />
      <div className="space-y-1.5">
        <Label htmlFor="draft-subject">Subject</Label>
        <Input id="draft-subject" value={subject} onChange={(e) => edit({ subject: e.target.value })} maxLength={200} />
        <p className="text-xs text-muted-foreground">The test copy gets a [TEST] prefix and a banner naming {draft.person.fullName}.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="draft-body">Body</Label>
        <Textarea id="draft-body" value={body} onChange={(e) => edit({ body: e.target.value })} className="min-h-80 leading-relaxed" maxLength={5000} />
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>
            {draft.generator === "ollama" ? "Rewritten locally by Ollama, checked for new facts" : "Template draft from your facts"}
            {draft.edited && " · edited by you"}
          </span>
          <span className={cn("tabular-nums", count > MAX_WORDS && "font-medium text-amber-700")}>
            {count} words{count > MAX_WORDS && ` (aim for under ${MAX_WORDS})`}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={onSave} disabled={!dirty || saving} variant="outline">
          {saving ? <LoaderCircle className="animate-spin" /> : <Save />} Save
        </Button>
        <Button onClick={onRegenerate} disabled={regenerating} variant="outline">
          {regenerating ? <LoaderCircle className="animate-spin" /> : <RefreshCw />} Regenerate
        </Button>
        <Button onClick={onSend} disabled={!testSend.enabled || sending} className="ml-auto" title="Cmd/Ctrl + Enter">
          {sending ? <LoaderCircle className="animate-spin" /> : <Send />} Send test to me
        </Button>
      </div>
      {draft.lastTestSend && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900" data-slot="last-test-send">
          <MailCheck className="size-4" aria-hidden />
          <span>
            Last test sent {new Date(draft.lastTestSend.at).toLocaleString()} via {draft.lastTestSend.transport}.
          </span>
          {draft.lastTestSend.previewUrl && (
            <a href={draft.lastTestSend.previewUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium underline">
              {draft.lastTestSend.transport === "ethereal" ? "Open Ethereal preview" : "Open mailbox"} <ExternalLink className="size-3.5" />
            </a>
          )}
          <Link href="/pipeline" className="ml-auto text-xs underline">
            Sent it from your own mailbox? Mark it sent in Pipeline
          </Link>
        </div>
      )}
    </div>
  );
}

export function DraftsWorkspace({ initial, personParam }: { initial: DraftsResponse; personParam: string | null }) {
  const [items, setItems] = useState(initial.items);
  const [testSend, setTestSend] = useState(initial.testSend);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initial.items.find((d) => d.personId === personParam)?.id ?? initial.items[0]?.id ?? null,
  );
  const [busy, setBusy] = useState<null | "top" | "regenerate" | "person">(null);
  const dirty = useRef(false);
  const requestedPerson = useRef<string | null>(null);

  const selected = items.find((d) => d.id === selectedId) ?? null;

  const merge = useCallback((incoming: DraftDTO[]) => {
    setItems((prev) => {
      const byId = new Map(prev.map((d) => [d.id, d]));
      for (const d of incoming) byId.set(d.id, d);
      return [...byId.values()].sort((a, b) => (a.match?.rank ?? 1e9) - (b.match?.rank ?? 1e9));
    });
  }, []);

  const select = useCallback(
    (id: string) => {
      if (id === selectedId) return;
      if (dirty.current && !window.confirm("Discard unsaved changes to this draft?")) return;
      dirty.current = false;
      setSelectedId(id);
    },
    [selectedId],
  );

  const draftTop = async () => {
    setBusy("top");
    try {
      const res = await createDrafts({ top: 5 });
      merge(res.items);
      if (res.items[0] && !dirty.current) setSelectedId(res.items[0].id);
      toast.success(res.created ? `Drafted ${res.created} new email${res.created === 1 ? "" : "s"}.` : "Your top 5 already have drafts.", {
        description: res.kept ? `${res.kept} existing draft${res.kept === 1 ? " was" : "s were"} kept as they are.` : undefined,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't create drafts.");
    } finally {
      setBusy(null);
    }
  };

  const regenerate = async () => {
    if (!selected) return;
    if ((selected.edited || dirty.current) && !window.confirm("Regenerate replaces your edits with a fresh template draft. Continue?")) return;
    setBusy("regenerate");
    try {
      const res = await createDrafts({ personIds: [selected.personId], regenerate: true });
      dirty.current = false;
      merge(res.items);
      toast.success("Draft regenerated from your facts.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't regenerate.");
    } finally {
      setBusy(null);
    }
  };

  // Arriving from a profile's "Draft email" button: draft that person if needed.
  useEffect(() => {
    if (!personParam || requestedPerson.current === personParam) return;
    requestedPerson.current = personParam;
    if (initial.items.some((d) => d.personId === personParam) || !initial.confirmedFacts) return;
    const run = async () => {
      setBusy("person");
      try {
        const res = await createDrafts({ personIds: [personParam] });
        merge(res.items);
        if (res.items[0]) setSelectedId(res.items[0].id);
        toast.success(`Drafted an email to ${res.items[0]?.person.fullName ?? "this founder"}.`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Couldn't draft for this person.");
      } finally {
        setBusy(null);
      }
    };
    void run();
  }, [initial.confirmedFacts, initial.items, merge, personParam]);

  // j / k to move through the list when not typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey || !items.length) return;
      if (e.key !== "j" && e.key !== "k") return;
      const i = items.findIndex((d) => d.id === selectedId);
      const next = items[Math.min(items.length - 1, Math.max(0, i + (e.key === "j" ? 1 : -1)))];
      if (next) select(next.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items, select, selectedId]);

  if (!initial.confirmedFacts) {
    return (
      <Card className="max-w-xl border-dashed">
        <CardContent className="flex flex-col items-start gap-3 py-6">
          <Users className="size-6 text-muted-foreground" aria-hidden />
          <div>
            <p className="font-medium">Confirm your background first</p>
            <p className="text-sm text-muted-foreground">Drafts are written only from facts you confirmed on Start, so nothing in an email is guessed.</p>
          </div>
          <Button asChild>
            <Link href="/start">Go to Start</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)_18rem] xl:grid-cols-[17rem_minmax(0,1fr)_20rem]">
      {/* Left: drafted people */}
      <aside className="space-y-2">
        <Button onClick={draftTop} disabled={busy !== null} className="w-full">
          {busy === "top" ? <LoaderCircle className="animate-spin" /> : <Sparkles />} Draft emails for top 5
        </Button>
        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
            {busy === "person" ? "Drafting…" : (
              <>
                No drafts yet. Draft your top 5, or pick someone on{" "}
                <Link href="/people" className="underline">
                  People
                </Link>
                .
              </>
            )}
          </p>
        ) : (
          <ul className="space-y-1" aria-label="Drafts">
            {items.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => select(d.id)}
                  aria-current={d.id === selectedId}
                  className={cn(
                    "w-full rounded-lg border px-3 py-2 text-left transition-colors hover:bg-muted/50",
                    d.id === selectedId ? "border-primary/40 bg-muted" : "border-transparent",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-medium">{d.person.fullName}</span>
                    {d.match && <span className="text-xs text-muted-foreground tabular-nums">#{d.match.rank}</span>}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {d.person.role ?? "Founder"} · {d.startup.name}
                  </div>
                  <div className="mt-1">
                    <StatusBadge draft={d} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        {items.length > 1 && <p className="px-1 text-xs text-muted-foreground">j / k to move · ⌘↵ to send a test</p>}
      </aside>

      {/* Middle: editor */}
      <section className="min-w-0">
        {selected ? (
          <DraftEditor
            key={`${selected.id}:${selected.updatedAt}`}
            draft={selected}
            testSend={testSend}
            regenerating={busy === "regenerate"}
            onRegenerate={regenerate}
            onDirtyChange={(d) => {
              dirty.current = d;
            }}
            onSaved={(d) => merge([d])}
            onSent={(d, sentToday) => {
              merge([d]);
              setTestSend((t) => ({ ...t, sentToday }));
            }}
          />
        ) : (
          <Card className="border-dashed">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              {busy ? "Drafting…" : "Select a draft, or draft emails for your top 5."}
            </CardContent>
          </Card>
        )}
      </section>

      {/* Right: profile + facts used */}
      <aside className="space-y-5">
        {selected && (
          <>
            <Card>
              <CardContent className="py-4">
                <DraftProfile draft={selected} />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="space-y-2 py-4">
                <h3 className="text-sm font-semibold">Facts used</h3>
                <p className="text-xs text-muted-foreground">Every sentence of the draft rests on one of these. Edit freely; your edits are yours to check.</p>
                <FactsUsed facts={selected.factsUsed} />
              </CardContent>
            </Card>
          </>
        )}
      </aside>
    </div>
  );
}
