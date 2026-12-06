// GET /api/outreach: this session's pipeline (OutreachListResponse). Each item
// has the status as you see it (a `sent` row with no reply after 5 days reads
// as follow_up_due), the last event, the next step and an overdue flag, plus
// counts per status. Nothing in the pipeline ever emails a founder.
import { NextResponse } from "next/server";
import { listOutreach } from "@/lib/outreach/store";
import { getOrCreateProfile } from "@/lib/session";

export async function GET() {
  const profile = await getOrCreateProfile();
  return NextResponse.json(await listOutreach(profile.id));
}
