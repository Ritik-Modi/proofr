// POST /api/outreach/[id]/events {type, text?, outcome?}: `note` adds a
// timeline note; marked_sent, replied, followed_up, meeting_booked, closed
// (outcome won | no_fit) and no_response also move the status (409 if that
// move is not allowed). marked_sent only records that you sent the email from
// your own mailbox: this tool never emails a founder. Returns OutreachDetail.
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, readJson } from "@/lib/http";
import { OutreachError, addOutreachEvent } from "@/lib/outreach/store";
import { postEventSchema } from "@/lib/outreach/types";
import { getOrCreateProfile } from "@/lib/session";

export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return badRequest("Outreach id must be a uuid.");
  const parsed = await readJson(request, postEventSchema);
  if ("response" in parsed) return parsed.response;
  const profile = await getOrCreateProfile();
  try {
    return NextResponse.json(await addOutreachEvent(profile.id, id, parsed.data));
  } catch (err) {
    if (err instanceof OutreachError) return badRequest(err.message, err.status);
    throw err;
  }
}
