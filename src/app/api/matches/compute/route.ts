// POST /api/matches/compute: scores every founder against this session's
// confirmed facts and stores the ranking. Also runs after facts are confirmed
// (PUT /api/profile/facts with confirm: true). Returns { count, computedAt }.
import { NextResponse } from "next/server";
import { computeMatches } from "@/lib/people/store";
import { getOrCreateProfile } from "@/lib/session";

export const maxDuration = 30;

export async function POST() {
  const profile = await getOrCreateProfile();
  return NextResponse.json(await computeMatches(profile.id));
}
