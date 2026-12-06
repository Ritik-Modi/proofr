import { Database, KanbanSquare, Mail, Sparkles, Users, type LucideIcon } from "lucide-react";
import type { StepId } from "@/lib/progress/steps";

/** `step` is the number shown in the sidebar; `stepId` links it to /api/progress. */
export type NavItem = { href: string; label: string; step?: number; stepId?: StepId; icon: LucideIcon };

export const NAV_ITEMS: NavItem[] = [
  { href: "/start", label: "Start", step: 1, stepId: "start", icon: Sparkles },
  { href: "/people", label: "People", step: 2, stepId: "people", icon: Users },
  { href: "/drafts", label: "Drafts", step: 3, stepId: "drafts", icon: Mail },
  { href: "/pipeline", label: "Pipeline", step: 4, stepId: "pipeline", icon: KanbanSquare },
  { href: "/data", label: "Data", icon: Database },
];

/** Step number for a page header eyebrow ("Step 2 of 4"). */
export const STEP_COUNT = NAV_ITEMS.filter((i) => i.step).length;
