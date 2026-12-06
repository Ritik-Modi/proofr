"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, ShieldCheck } from "lucide-react";
import type { ProgressResponse } from "@/lib/progress/steps";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { NAV_ITEMS, STEP_COUNT } from "./nav-items";
import { PROGRESS_EVENT } from "./progress-events";

/** Re-reads step progress on every navigation and after every write (see progress-events.ts). */
function useProgress() {
  const pathname = usePathname();
  const [progress, setProgress] = useState<ProgressResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetch("/api/progress")
        .then((r) => (r.ok ? (r.json() as Promise<ProgressResponse>) : null))
        .then((p) => !cancelled && p && setProgress(p))
        .catch(() => {});
    void load();
    window.addEventListener(PROGRESS_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(PROGRESS_EVENT, load);
    };
  }, [pathname]);

  return progress;
}

export function Sidebar() {
  const pathname = usePathname();
  const progress = useProgress();
  const steps = new Map(progress?.steps.map((s) => [s.id, s]));
  const doneCount = progress?.steps.filter((s) => s.done).length ?? 0;

  return (
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground">
      <Link href="/" className="flex items-center gap-2.5 px-5 py-5">
        <Logo className="size-8" />
        <span>
          <span className="block text-base font-semibold leading-tight tracking-tight">Common Ground</span>
          <span className="block text-xs text-muted-foreground">Warm outreach to Indian startups</span>
        </span>
      </Link>

      <div className="px-5 pb-2">
        <div className="mb-1 flex justify-between text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          <span>Your progress</span>
          <span className="tabular-nums">
            {doneCount}/{STEP_COUNT}
          </span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-sidebar-accent" aria-hidden>
          <div className="h-full rounded-full bg-sidebar-primary transition-all" style={{ width: `${(doneCount / STEP_COUNT) * 100}%` }} />
        </div>
      </div>

      <nav className="flex flex-col gap-0.5 px-3 py-2" aria-label="Steps">
        {NAV_ITEMS.map(({ href, label, step, stepId, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          const state = stepId ? steps.get(stepId) : undefined;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              title={state?.detail}
              className={cn(
                "group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
                !step && "mt-3 border-t pt-3",
                active
                  ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
              )}
            >
              {step ? (
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium tabular-nums",
                    state?.done
                      ? "border-sidebar-primary bg-sidebar-primary text-sidebar-primary-foreground"
                      : active
                        ? "border-sidebar-primary text-sidebar-accent-foreground"
                        : "border-border",
                  )}
                  aria-label={state?.done ? `Step ${step}, done` : `Step ${step}`}
                >
                  {state?.done ? <Check className="size-3" strokeWidth={3} /> : step}
                </span>
              ) : (
                <Icon className="size-4 shrink-0" aria-hidden />
              )}
              <span className="min-w-0">
                <span className="block">{label}</span>
                {state && <span className="block truncate text-[11px] font-normal text-muted-foreground">{state.detail}</span>}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto p-3">
        <div className="flex gap-2 rounded-lg border bg-background p-3 text-xs" data-slot="test-send-note">
          <ShieldCheck className="size-4 shrink-0 text-emerald-600" aria-hidden />
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">Test sends go only to you.</span>{" "}
            {progress?.testRecipient ? (
              <>
                Locked to <span className="break-all font-medium text-foreground">{progress.testRecipient}</span>.
              </>
            ) : null}{" "}
            Founders are never emailed.
          </p>
        </div>
      </div>
    </aside>
  );
}
