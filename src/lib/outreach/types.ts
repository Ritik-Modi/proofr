// Shapes used by the outreach API routes and the /pipeline screen.
// Client-safe (no server imports).
import { z } from "zod";
import { OUTREACH_STATUSES } from "@/db/schema";
import { POSTABLE_EVENTS, type OutreachStatus } from "./status";
import type { OutreachView } from "./view";

export type OutreachItem = OutreachView & {
  id: string;
  personId: string;
  /** The stored status (follow_up_due is never stored; it reads from sent). */
  storedStatus: OutreachStatus;
  notes: string | null;
  nextStep: string | null;
  /** YYYY-MM-DD */
  nextStepOn: string | null;
  updatedAt: string;
  createdAt: string;
  draftId: string | null;
  rank: number | null;
  person: { fullName: string; role: string | null; isTechnical: boolean };
  startup: { name: string; city: string | null; website: string };
};

export type OutreachEventDTO = { id: string; type: string; payload: Record<string, unknown>; at: string };

/** GET /api/outreach */
export type OutreachListResponse = {
  items: OutreachItem[];
  counts: Record<OutreachStatus, number>;
  /** Today in India time (YYYY-MM-DD), used for the overdue flag. */
  today: string;
  followUpDays: number;
};

/** GET /api/outreach/[id], and the response of PATCH and POST events. */
export type OutreachDetail = { item: OutreachItem; events: OutreachEventDTO[] };

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "use YYYY-MM-DD")
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), "not a real date");
const text = (max: number) =>
  z
    .string()
    .max(max)
    .nullable()
    .transform((s) => (s?.trim() ? s.trim() : null));

/**
 * PATCH /api/outreach/[id]. Field names in camelCase like the rest of the API;
 * the column names (next_step, next_step_on) are accepted too.
 */
export const patchOutreachSchema = z
  .object({
    status: z.enum(OUTREACH_STATUSES).optional(),
    notes: text(5000).optional(),
    nextStep: text(200).optional(),
    nextStepOn: dateOnly.nullable().optional(),
    next_step: text(200).optional(),
    next_step_on: dateOnly.nullable().optional(),
  })
  .transform(({ next_step, next_step_on, ...b }) => ({
    ...b,
    nextStep: b.nextStep !== undefined ? b.nextStep : next_step,
    nextStepOn: b.nextStepOn !== undefined ? b.nextStepOn : next_step_on,
  }))
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: "send status, notes, nextStep and/or nextStepOn" });
export type PatchOutreachInput = z.output<typeof patchOutreachSchema>;

export const POSTABLE_EVENT_TYPES = Object.keys(POSTABLE_EVENTS) as (keyof typeof POSTABLE_EVENTS)[];

/** POST /api/outreach/[id]/events. `note` needs text; the others move the status. */
export const postEventSchema = z
  .object({
    type: z.enum(POSTABLE_EVENT_TYPES as [keyof typeof POSTABLE_EVENTS, ...(keyof typeof POSTABLE_EVENTS)[]]),
    text: text(2000).optional(),
    /** Only for `closed`. */
    outcome: z.enum(["won", "no_fit"]).optional(),
  })
  .refine((b) => b.type !== "note" || Boolean(b.text), { message: "a note needs text", path: ["text"] })
  .refine((b) => b.outcome === undefined || b.type === "closed", { message: "outcome is only for closed", path: ["outcome"] });
export type PostEventInput = z.output<typeof postEventSchema>;
