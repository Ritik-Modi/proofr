// GET /api/outreach/[id]: one row with its event timeline (OutreachDetail).
// PATCH /api/outreach/[id] {status?, notes?, nextStep?, nextStepOn?} (also
// next_step / next_step_on): each real change appends an outreach event; a
// status move must be allowed (409 otherwise, see lib/outreach/status.ts).
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, readJson } from "@/lib/http";
import { OutreachError, getOutreachDetail, updateOutreach } from "@/lib/outreach/store";
import { patchOutreachSchema } from "@/lib/outreach/types";
import { getOrCreateProfile } from "@/lib/session";

export async function GET(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return badRequest("Outreach id must be a uuid.");
  const profile = await getOrCreateProfile();
  const detail = await getOutreachDetail(profile.id, id);
  if (!detail) return badRequest("No such outreach row.", 404);
  return NextResponse.json(detail);
}

export async function PATCH(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return badRequest("Outreach id must be a uuid.");
  const parsed = await readJson(request, patchOutreachSchema);
  if ("response" in parsed) return parsed.response;
  const profile = await getOrCreateProfile();
  try {
    return NextResponse.json(await updateOutreach(profile.id, id, parsed.data));
  } catch (err) {
    if (err instanceof OutreachError) return badRequest(err.message, err.status);
    throw err;
  }
}
