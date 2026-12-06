// Shapes shared by the profile API routes and the /start screen.
import { z } from "zod";
import { FACT_KINDS, FACT_SOURCES } from "@/db/schema";
import type { FactKind } from "@/lib/cv/normalize";

export type { FactKind };
export type FactSource = (typeof FACT_SOURCES)[number];

export type FactDTO = {
  id: string;
  kind: FactKind;
  value: string;
  normalized: string;
  source: FactSource;
  confirmed: boolean;
};

export type ProfileState = {
  profile: {
    fullName: string | null;
    headline: string | null;
    city: string | null;
    cvFilename: string | null;
    hasCv: boolean;
    answers: Record<string, unknown> | null;
    onboardedAt: string | null;
  };
  facts: FactDTO[];
};

const factValue = z.string().trim().min(1).max(120);

/** Body of PUT /api/profile/facts. Every part is optional. */
export const factEditsSchema = z.object({
  add: z.array(z.object({ kind: z.enum(FACT_KINDS), value: factValue })).max(50).default([]),
  update: z.array(z.object({ id: z.uuid(), value: factValue })).max(50).default([]),
  remove: z.array(z.uuid()).max(200).default([]),
  confirm: z.boolean().default(false),
});
export type FactEdits = z.infer<typeof factEditsSchema>;
export type FactEditsInput = z.input<typeof factEditsSchema>;
