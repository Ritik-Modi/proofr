// Shapes used by the drafts API routes and the /drafts screen. Client-safe
// (no server imports).
import { z } from "zod";
import type { DraftFact, Evidence, OUTREACH_STATUSES, STAGES } from "@/db/schema";
import type { TestSendStatus } from "@/lib/mail/config";

export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];

export type DraftDTO = {
  id: string;
  personId: string;
  subject: string;
  body: string;
  factsUsed: DraftFact[];
  generator: "template" | "ollama";
  edited: boolean;
  updatedAt: string;
  outreach: { id: string; status: OutreachStatus } | null;
  lastTestSend: { at: string; transport: string; messageId: string | null; previewUrl: string | null } | null;
  person: { fullName: string; firstName: string | null; role: string | null; isTechnical: boolean };
  startup: {
    name: string;
    website: string;
    city: string | null;
    stage: (typeof STAGES)[number] | null;
    sectors: string[];
    oneLiner: string | null;
    hiringSignal: string | null;
  };
  match: { rank: number; score: number; reason: string; reasonEvidence: Evidence[] } | null;
};

export type TestSendState = TestSendStatus & { sentToday: number; limit: number };

/** GET /api/drafts */
export type DraftsResponse = { items: DraftDTO[]; testSend: TestSendState; confirmedFacts: number };

/** POST /api/drafts: either explicit person ids or the top N ranked founders. */
export const createDraftsSchema = z
  .object({
    personIds: z.array(z.uuid()).min(1).max(20).optional(),
    top: z.number().int().min(1).max(20).optional(),
    /** Rewrite existing drafts (discarding edits). Without it, existing drafts are kept. */
    regenerate: z.boolean().default(false),
  })
  .refine((b) => Boolean(b.personIds) !== Boolean(b.top), { message: "send either personIds or top" });
export type CreateDraftsInput = z.input<typeof createDraftsSchema>;

/** POST /api/drafts response. */
export type CreateDraftsResponse = { items: DraftDTO[]; created: number; regenerated: number; kept: number };

/** PATCH /api/drafts/[id] */
export const updateDraftSchema = z
  .object({
    subject: z.string().trim().min(1).max(200).optional(),
    body: z.string().trim().min(1).max(5000).optional(),
  })
  .refine((b) => b.subject !== undefined || b.body !== undefined, { message: "send subject and/or body" });

/** POST /api/drafts/[id]/test-send response. */
export type TestSendResponse = {
  draft: DraftDTO;
  send: { transport: string; recipient: string; messageId: string; previewUrl: string | null; subject: string; sentToday: number; limit: number };
};
