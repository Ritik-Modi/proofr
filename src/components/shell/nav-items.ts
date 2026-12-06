import { Database, KanbanSquare, Mail, Sparkles, Users, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; step: string; icon: LucideIcon };

export const NAV_ITEMS: NavItem[] = [
  { href: "/start", label: "Start", step: "1", icon: Sparkles },
  { href: "/people", label: "People", step: "2", icon: Users },
  { href: "/drafts", label: "Drafts", step: "3", icon: Mail },
  { href: "/pipeline", label: "Pipeline", step: "4", icon: KanbanSquare },
  { href: "/data", label: "Data", step: "", icon: Database },
];
