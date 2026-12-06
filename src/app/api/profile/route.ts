// GET /api/profile: this session's profile and facts.
import { NextResponse } from "next/server";
import { getProfileState } from "@/lib/profile/store";
import { getOrCreateProfile } from "@/lib/session";

export async function GET() {
  const profile = await getOrCreateProfile();
  return NextResponse.json(await getProfileState(profile.id));
}
