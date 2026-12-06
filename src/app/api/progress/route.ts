// GET /api/progress: which of the four steps this session has done, for the
// sidebar (see ProgressResponse in src/lib/progress/steps.ts).
import { NextResponse } from "next/server";
import { getProgress } from "@/lib/progress/store";
import { getOrCreateProfile } from "@/lib/session";

export async function GET() {
  const profile = await getOrCreateProfile();
  return NextResponse.json(await getProgress(profile.id));
}
