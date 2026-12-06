// GET /api/matches?sector=&stage=&city=&technical=1: this session's ranked
// founders (see MatchesResponse in src/lib/people/types.ts). Filters narrow
// the list; ranks stay the overall ranks.
import { NextResponse, type NextRequest } from "next/server";
import { listMatches } from "@/lib/people/store";
import { parseMatchFilters } from "@/lib/people/types";
import { getOrCreateProfile } from "@/lib/session";

export async function GET(request: NextRequest) {
  const profile = await getOrCreateProfile();
  return NextResponse.json(await listMatches(profile.id, parseMatchFilters(request.nextUrl.searchParams)));
}
