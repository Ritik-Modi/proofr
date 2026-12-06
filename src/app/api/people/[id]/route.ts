// GET /api/people/[id]: one founder with their startup, experience, education
// and, if matches are computed, this session's match (score, rank, evidence).
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { badRequest } from "@/lib/http";
import { getPersonDetail } from "@/lib/people/store";
import { getOrCreateProfile } from "@/lib/session";

export async function GET(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return badRequest("Person id must be a uuid.");
  const profile = await getOrCreateProfile();
  const detail = await getPersonDetail(profile.id, id);
  if (!detail) return badRequest("No such person.", 404);
  return NextResponse.json(detail);
}
