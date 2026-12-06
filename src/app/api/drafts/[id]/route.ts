// PATCH /api/drafts/[id] {subject?, body?}: saves your edit, marks the draft
// edited and adds an `edited` outreach event (only if something changed).
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, readJson } from "@/lib/http";
import { updateDraft } from "@/lib/drafts/store";
import { updateDraftSchema } from "@/lib/drafts/types";
import { getOrCreateProfile } from "@/lib/session";

export async function PATCH(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return badRequest("Draft id must be a uuid.");
  const parsed = await readJson(request, updateDraftSchema);
  if ("response" in parsed) return parsed.response;
  const profile = await getOrCreateProfile();
  const draft = await updateDraft(profile.id, id, parsed.data);
  if (!draft) return badRequest("No such draft.", 404);
  return NextResponse.json(draft);
}
