"use client";

// The "What we read" panel: every fact as an editable chip, grouped by kind,
// split into what came from the CV and what came from your answers (plus
// anything you added by hand). Click a chip to edit it, x to remove it.
import { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { FactDTO, FactEditsInput, FactKind } from "@/lib/profile/types";
import { KIND_META, KIND_ORDER } from "./kinds";

type Props = {
  facts: FactDTO[];
  busy: boolean;
  onEdit: (edits: FactEditsInput) => void;
};

function FactChip({ fact, busy, onEdit }: { fact: FactDTO; busy: boolean; onEdit: Props["onEdit"] }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(fact.value);
  const meta = KIND_META[fact.kind];

  if (editing) {
    return (
      <form
        className="inline-flex items-center gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          setEditing(false);
          if (draft.trim() && draft.trim() !== fact.value) onEdit({ update: [{ id: fact.id, value: draft.trim() }] });
        }}
      >
        <Input
          autoFocus
          value={draft}
          maxLength={120}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
          className="h-7 w-44 text-xs"
          aria-label={`Edit ${fact.value}`}
        />
        <Button type="submit" size="icon-xs" variant="ghost" aria-label="Save">
          <Check />
        </Button>
      </form>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-full border pl-2.5 pr-1 text-xs font-medium",
        meta.chip,
        fact.source === "manual" && "border-dashed",
      )}
      title={fact.source === "manual" ? "Added by you" : `Read from your ${fact.source === "cv" ? "CV" : "answers"}`}
    >
      <button
        type="button"
        className="max-w-56 truncate hover:underline disabled:no-underline"
        disabled={busy}
        onClick={() => {
          setDraft(fact.value);
          setEditing(true);
        }}
      >
        {fact.value}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => onEdit({ remove: [fact.id] })}
        className="rounded-full p-0.5 opacity-60 hover:bg-black/5 hover:opacity-100"
        aria-label={`Remove ${fact.value}`}
      >
        <X className="size-3" />
      </button>
    </span>
  );
}

function FactGroups({ facts, busy, onEdit, empty }: Props & { empty: string }) {
  const kinds = KIND_ORDER.filter((k) => facts.some((f) => f.kind === k));
  if (!kinds.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="space-y-3">
      {kinds.map((kind) => {
        const Icon = KIND_META[kind].icon;
        return (
          <div key={kind}>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Icon className="size-3.5" />
              {KIND_META[kind].label}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {facts
                .filter((f) => f.kind === kind)
                .map((f) => (
                  <FactChip key={`${f.id}:${f.value}`} fact={f} busy={busy} onEdit={onEdit} />
                ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AddFact({ busy, onEdit }: Pick<Props, "busy" | "onEdit">) {
  const [kind, setKind] = useState<FactKind>("skill");
  const [value, setValue] = useState("");
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim()) return;
        onEdit({ add: [{ kind, value: value.trim() }] });
        setValue("");
      }}
    >
      <Select value={kind} onValueChange={(v) => setKind(v as FactKind)}>
        <SelectTrigger size="sm" className="w-40" aria-label="Kind of fact">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {KIND_ORDER.map((k) => (
            <SelectItem key={k} value={k}>
              {KIND_META[k].label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        value={value}
        maxLength={120}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Add something we missed"
        className="h-8 text-sm"
      />
      <Button type="submit" size="sm" variant="outline" disabled={busy || !value.trim()}>
        <Plus /> Add
      </Button>
    </form>
  );
}

export function FactsPanel({ facts, busy, onEdit }: Props) {
  const fromCv = facts.filter((f) => f.source === "cv");
  const fromAnswers = facts.filter((f) => f.source !== "cv");
  const unconfirmed = facts.filter((f) => !f.confirmed).length;

  return (
    <section className="rounded-xl border bg-card p-5 shadow-xs">
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">What we read</h2>
          <p className="text-xs text-muted-foreground">Click a chip to fix it, x to drop it. Only confirmed facts are used.</p>
        </div>
        {facts.length > 0 &&
          (unconfirmed ? (
            <Badge variant="outline">{unconfirmed} to confirm</Badge>
          ) : (
            <Badge className="bg-emerald-600 text-white">Confirmed</Badge>
          ))}
      </div>

      <div className="space-y-5">
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">From your CV</h3>
          <FactGroups facts={fromCv} busy={busy} onEdit={onEdit} empty="Upload or paste a CV to see what we pick up." />
        </div>
        <div className="border-t pt-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">From your answers</h3>
          <FactGroups facts={fromAnswers} busy={busy} onEdit={onEdit} empty="Answer the questions to add more." />
        </div>
        <div className="border-t pt-4">
          <AddFact busy={busy} onEdit={onEdit} />
        </div>
      </div>
    </section>
  );
}
