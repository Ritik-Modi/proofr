// Email candidates on the profile view (PLAN.md Step 3 and section 6):
// address, pattern, confidence band badge; hover the badge for the evidence.
import { MailSearch, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { BAND_LABEL, type Band } from "@/lib/emailfind/score";
import type { EmailCandidateDTO, EmailCandidatesDTO } from "@/lib/people/types";

const BAND_CLASS: Record<Band, string> = {
  likely: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  possible: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200",
  guess: "border-border bg-muted text-muted-foreground",
  no_mx: "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
};

const ORIGIN_LABEL: Record<EmailCandidateDTO["origin"], string> = {
  public_page: "published",
  corroborated: "corroborated",
  pattern: "pattern",
};

const SHOWN = 3;

export function BandBadge({ band, confidence }: { band: Band; confidence?: number }) {
  return (
    <span className={cn("inline-flex h-5 items-center gap-1 rounded-full border px-2 text-xs font-medium whitespace-nowrap", BAND_CLASS[band])}>
      {BAND_LABEL[band]}
      {confidence !== undefined && <span className="tabular-nums opacity-70">{confidence}</span>}
    </span>
  );
}

function Row({ c }: { c: EmailCandidateDTO }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5 text-sm">
      <span className="min-w-0">
        <span className="font-mono text-[13px] break-all">{c.address}</span>
        <span className="ml-2 text-xs text-muted-foreground">
          {c.pattern ? `${c.pattern}@` : ORIGIN_LABEL[c.origin]}
          {c.origin === "corroborated" && " · corroborated"}
        </span>
      </span>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" className="rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" aria-label={`${BAND_LABEL[c.band]}, confidence ${c.confidence} of 100. Show evidence`}>
            <BandBadge band={c.band} confidence={c.confidence} />
          </button>
        </TooltipTrigger>
        <TooltipContent side="left" className="block max-w-sm">
          <p className="mb-1 font-medium">Confidence {c.confidence} / 100</p>
          <ul className="list-disc space-y-0.5 pl-4">
            {c.evidence.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </TooltipContent>
      </Tooltip>
    </li>
  );
}

export function EmailCandidates({ data }: { data: EmailCandidatesDTO }) {
  if (!data.items.length) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground" data-slot="email-candidates">
        <MailSearch className="size-4" aria-hidden />
        Not looked up yet (run <code>pnpm emails:find</code>). Test sends always go to you, never to the founder.
      </div>
    );
  }
  const top = data.items.slice(0, SHOWN);
  const rest = data.items.slice(SHOWN);
  return (
    <div className="space-y-2 rounded-lg border p-3" data-slot="email-candidates">
      <ul className="divide-y">
        {top.map((c, i) => (
          // Masked addresses can repeat, so the index is the key.
          <Row key={i} c={c} />
        ))}
      </ul>
      {rest.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-xs text-muted-foreground">{rest.length} more patterns</summary>
          <ul className="divide-y">
            {rest.map((c, i) => (
              <Row key={i} c={c} />
            ))}
          </ul>
        </details>
      )}
      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          Generated from the name and the domain&apos;s MX record only; no mail server was contacted. These addresses are
          never a send target: test sends go only to you.
          {data.masked && " Local parts are hidden on the hosted demo."}
        </span>
      </p>
    </div>
  );
}
