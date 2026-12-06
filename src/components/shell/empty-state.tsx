import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/** One empty-state card for every page: icon, title, a sentence, and the next action. */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <div className="flex max-w-xl flex-col items-start gap-3 rounded-xl border border-dashed bg-muted/30 p-6">
      <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      <div>
        <p className="font-medium">{title}</p>
        <div className="mt-1 text-sm text-muted-foreground">{children}</div>
      </div>
      {action && (
        <Button asChild>
          <Link href={action.href}>
            {action.label} <ArrowRight />
          </Link>
        </Button>
      )}
    </div>
  );
}
