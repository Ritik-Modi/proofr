// Display metadata per fact kind: label, icon and chip colour. Shared with
// later screens (connection chips on /people use the same colours).
import { Briefcase, Code, GraduationCap, Heart, House, MapPin, Rocket, Sparkles, type LucideIcon } from "lucide-react";
import type { FactKind } from "@/lib/profile/types";

export const KIND_META: Record<FactKind, { label: string; icon: LucideIcon; chip: string }> = {
  education: { label: "Education", icon: GraduationCap, chip: "bg-sky-50 text-sky-900 border-sky-200" },
  company: { label: "Companies", icon: Briefcase, chip: "bg-violet-50 text-violet-900 border-violet-200" },
  skill: { label: "Skills", icon: Code, chip: "bg-emerald-50 text-emerald-900 border-emerald-200" },
  interest: { label: "Sectors you care about", icon: Sparkles, chip: "bg-amber-50 text-amber-900 border-amber-200" },
  stage: { label: "Startup stage", icon: Rocket, chip: "bg-orange-50 text-orange-900 border-orange-200" },
  location: { label: "Where you'd work", icon: MapPin, chip: "bg-rose-50 text-rose-900 border-rose-200" },
  hometown: { label: "Where you grew up", icon: House, chip: "bg-teal-50 text-teal-900 border-teal-200" },
  activity: { label: "Outside work", icon: Heart, chip: "bg-pink-50 text-pink-900 border-pink-200" },
};

/** Order of kind groups in the "What we read" panel. */
export const KIND_ORDER: FactKind[] = ["education", "company", "skill", "interest", "stage", "location", "hometown", "activity"];
