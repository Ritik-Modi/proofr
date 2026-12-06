// GET /api/drafts: this session's drafts (DraftsResponse), plus whether test
// send is enabled and to which locked recipient.
// POST /api/drafts {personIds} | {top: 5}, optional {regenerate: true}:
// generates drafts from confirmed facts and match evidence. A new draft also
// creates the person's outreach row (status `drafted`) and a `drafted` event.
import { NextResponse } from "next/server";
import { badRequest, readJson } from "@/lib/http";
import { DraftError, countConfirmedFacts, createDrafts, getTestSendState, listDrafts } from "@/lib/drafts/store";
import { createDraftsSchema, type DraftsResponse } from "@/lib/drafts/types";
import { getOrCreateProfile } from "@/lib/session";

// POST can draft up to 20 people (and compute matches first).
export const maxDuration = 30;

export async function GET() {
  const profile = await getOrCreateProfile();
  const body: DraftsResponse = {
    items: await listDrafts(profile.id),
    testSend: await getTestSendState(profile.id),
    confirmedFacts: await countConfirmedFacts(profile.id),
  };
  return NextResponse.json(body);
}

export async function POST(request: Request) {
  const parsed = await readJson(request, createDraftsSchema);
  if ("response" in parsed) return parsed.response;
  const profile = await getOrCreateProfile();
  try {
    return NextResponse.json(await createDrafts(profile.id, parsed.data));
  } catch (err) {
    if (err instanceof DraftError) return badRequest(err.message, err.status);
    throw err;
  }
}
