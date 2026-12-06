// Outreach status badge, shared by /pipeline, /people and /drafts.
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { STATUS_HINT, STATUS_LABEL } from "@/lib/outreach/labels";
import type { OutreachStatus } from "@/lib/outreach/status";
import { cn } from "@/lib/utils";

export const STATUS_TONE: Record<OutreachStatus, string> = {
  drafted: "bg-slate-100 text-slate-700 border-slate-200",
  test_sent: "bg-sky-50 text-sky-800 border-sky-200",
  sent: "bg-indigo-50 text-indigo-800 border-indigo-200",
  replied: "bg-emerald-50 text-emerald-800 border-emerald-200",
  follow_up_due: "bg-amber-100 text-amber-900 border-amber-300",
  followed_up: "bg-violet-50 text-violet-800 border-violet-200",
  meeting_booked: "bg-green-600 text-white border-green-600",
  closed: "bg-zinc-100 text-zinc-600 border-zinc-200",
  no_response: "bg-rose-50 text-rose-700 border-rose-200",
};

/** The colour dot used in column headers. */
export const STATUS_DOT: Record<OutreachStatus, string> = {
  drafted: "bg-slate-400",
  test_sent: "bg-sky-500",
  sent: "bg-indigo-500",
  replied: "bg-emerald-500",
  follow_up_due: "bg-amber-500",
  followed_up: "bg-violet-500",
  meeting_booked: "bg-green-600",
  closed: "bg-zinc-400",
  no_response: "bg-rose-400",
};

export function OutreachStatusBadge({ status, className }: { status: OutreachStatus; className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          data-slot="outreach-status"
          data-status={status}
          className={cn("inline-flex h-5 shrink-0 items-center rounded-full border px-2 text-xs font-normal whitespace-nowrap", STATUS_TONE[status], className)}
        >
          {STATUS_LABEL[status]}
        </span>
      </TooltipTrigger>
      <TooltipContent>{STATUS_HINT[status]}</TooltipContent>
    </Tooltip>
  );
}
