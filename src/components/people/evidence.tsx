// Connection chips: one per evidence item, coloured and iconed like the fact
// kinds on /start (src/components/start/kinds.tsx), so "IIT Bombay" looks the
// same in "What we read" and in the People table.
import { ExternalLink, Hammer, UserCog } from "lucide-react";
import { KIND_META } from "@/components/start/kinds";
import type { Evidence } from "@/db/schema";
import type { FactKind } from "@/lib/profile/types";
import { cn } from "@/lib/utils";

type Meta = { kind: FactKind; label: string };

const EVIDENCE_META: Record<string, Meta> = {
  education: { kind: "education", label: "Same college" },
  education_city: { kind: "education", label: "Studied in the same city" },
  company: { kind: "company", label: "Same past employer" },
  stack: { kind: "skill", label: "Same stack" },
  sector: { kind: "interest", label: "Sector you care about" },
  location: { kind: "location", label: "Where you want to work" },
  stage: { kind: "stage", label: "Stage you want" },
  hiring: { kind: "stage", label: "Hiring engineers" },
  role: { kind: "skill", label: "Technical founder" },
};

const metaOf = (type: string): Meta => EVIDENCE_META[type] ?? { kind: "activity", label: type };

export const evidenceLabel = (type: string) => metaOf(type).label;

/** Hiring and role are facts about the founder only, never "you both", so they have no "you have" half. */
export const isSignal = (type: string) => type === "hiring" || type === "role";

/** One-line explanation, e.g. "Same stack: you have TypeScript; they have TypeScript". */
export function evidenceSentence(e: Evidence, sep = "; "): string {
  const label = evidenceLabel(e.type);
  return isSignal(e.type) ? `${label}: ${e.personFact}` : `${label}: you have ${e.userFact}${sep}they have ${e.personFact}`;
}

/** Short chip text: the shared value itself. */
export function chipText(e: Evidence): string {
  switch (e.type) {
    case "education":
    case "company":
      return e.userFact;
    case "education_city":
      return `Studied in ${e.personFact.split(", ").at(-1)}`;
    case "hiring":
      return "Hiring engineers";
    case "role":
      return "Technical founder";
    default:
      return e.personFact;
  }
}

export function EvidenceChip({ e, className }: { e: Evidence; className?: string }) {
  const meta = metaOf(e.type);
  const Icon = e.type === "hiring" ? Hammer : e.type === "role" ? UserCog : KIND_META[meta.kind].icon;
  return (
    <span
      className={cn(
        "inline-flex h-6 max-w-full items-center gap-1 truncate rounded-full border px-2 text-xs font-medium",
        KIND_META[meta.kind].chip,
        className,
      )}
      title={evidenceSentence(e)}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      <span className="truncate">{chipText(e)}</span>
    </span>
  );
}

export function SourceLink({ url, label = "source" }: { url: string; label?: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      title={url}
      className="inline-flex items-center gap-0.5 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
    >
      {label}
      <ExternalLink className="size-3" aria-hidden />
    </a>
  );
}

export function ScoreBar({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-2" title={`${score} of 100 points`}>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, Math.min(100, score))}%` }} />
      </div>
      <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">{Math.round(score)}</span>
    </div>
  );
}
