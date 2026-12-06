// POST /api/profile/answers: the onboarding questions. Replaces the facts from
// earlier answers with new, unconfirmed ones and returns the profile state.
import { NextResponse } from "next/server";
import { answersSchema, parseAnswers } from "@/lib/cv";
import { getProfileState, saveAnswers } from "@/lib/profile/store";
import { refreshMatches } from "@/lib/people/store";
import { getOrCreateProfile } from "@/lib/session";
import { readJson } from "@/lib/http";

export async function POST(request: Request) {
  const body = await readJson(request, answersSchema);
  if ("response" in body) return body.response;
  const profile = await getOrCreateProfile();
  await saveAnswers(profile.id, body.data, parseAnswers(body.data));
  await refreshMatches(profile.id);
  return NextResponse.json(await getProfileState(profile.id));
}
