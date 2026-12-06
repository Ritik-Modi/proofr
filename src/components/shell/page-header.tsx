import { STEP_COUNT } from "./nav-items";

/** Same header on every page: optional "Step N of 4" eyebrow, title, one-line description, optional actions. */
export function PageHeader({
  title,
  description,
  step,
  actions,
}: {
  title: string;
  description: string;
  step?: { n: number; label: string };
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b pb-5">
      <div className="min-w-0 max-w-3xl">
        {step && (
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-primary">
            Step {step.n} of {STEP_COUNT} · {step.label}
          </p>
        )}
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}
