// POST /api/drafts/[id]/test-send (no body): sends the draft to the locked
// test recipient (TEST_RECIPIENT, never the founder) after every guardrail in
// src/lib/mail/guard.ts. On success the outreach row moves to `test_sent` and
// a `test_sent` event stores transport, message id and preview URL.
// Errors: 403 guardrail refusal, 404 unknown draft, 429 daily limit,
// 503 test send disabled, 502 transport failure.
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { badRequest } from "@/lib/http";
import { getDraft, testSendDeps } from "@/lib/drafts/store";
import type { TestSendResponse } from "@/lib/drafts/types";
import { TestSendError, sendTestEmail } from "@/lib/mail";
import { getOrCreateProfile } from "@/lib/session";

// Nodemailer (SMTP over TCP) needs the Node.js runtime. The first send on a
// cold instance also creates the Ethereal account, which takes a few seconds.
export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return badRequest("Draft id must be a uuid.");
  const profile = await getOrCreateProfile();
  try {
    const send = await sendTestEmail(id, { profileId: profile.id }, testSendDeps());
    const body: TestSendResponse = { draft: (await getDraft(profile.id, id))!, send };
    return NextResponse.json(body);
  } catch (err) {
    if (err instanceof TestSendError) return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    throw err;
  }
}
