// PUT /api/profile/facts: add, edit, remove and/or confirm facts.
// Body: { add?: [{kind, value}], update?: [{id, value}], remove?: [id], confirm?: true }
// Matching only uses confirmed facts; "confirm" confirms all of them and
// recomputes this session's matches, so /people is ready right away. Other
// edits refresh existing matches so no reason rests on a changed fact.
import { NextResponse } from "next/server";
import { factEditsSchema } from "@/lib/profile/types";
import { refreshMatches } from "@/lib/people/store";
import { applyFactEdits, getProfileState } from "@/lib/profile/store";
import { getOrCreateProfile } from "@/lib/session";
import { readJson } from "@/lib/http";

export async function PUT(request: Request) {
  const body = await readJson(request, factEditsSchema);
  if ("response" in body) return body.response;
  const profile = await getOrCreateProfile();
  await applyFactEdits(profile.id, body.data);
  const matches = await refreshMatches(profile.id, body.data.confirm);
  return NextResponse.json({ ...(await getProfileState(profile.id)), ...(matches && { matches }) });
}
