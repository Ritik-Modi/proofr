// Counts behind the sidebar's step progress. Server only, scoped to one profile.
import { and, eq, notInArray } from "drizzle-orm";
import { getDb } from "@/db";
import { drafts, matches, outreach, outreachEvents, profileFacts } from "@/db/schema";
import { readMailConfig } from "@/lib/mail";
import { progressSteps, type ProgressCounts, type ProgressResponse } from "./steps";

export async function getProgressCounts(profileId: string): Promise<ProgressCounts> {
  const db = getDb();
  const [confirmedFacts, ranked, draftCount, testSends, tracked] = await Promise.all([
    db.$count(profileFacts, and(eq(profileFacts.profileId, profileId), eq(profileFacts.confirmed, true))),
    db.$count(matches, eq(matches.profileId, profileId)),
    db.$count(drafts, eq(drafts.profileId, profileId)),
    db
      .select({ id: outreachEvents.id })
      .from(outreachEvents)
      .innerJoin(outreach, eq(outreach.id, outreachEvents.outreachId))
      .where(and(eq(outreach.profileId, profileId), eq(outreachEvents.type, "test_sent")))
      .then((rows) => rows.length),
    db.$count(outreach, and(eq(outreach.profileId, profileId), notInArray(outreach.status, ["drafted", "test_sent"]))),
  ]);
  return { confirmedFacts, ranked, drafts: draftCount, testSends, tracked };
}

export async function getProgress(profileId: string): Promise<ProgressResponse> {
  const mail = readMailConfig(process.env);
  return {
    steps: progressSteps(await getProgressCounts(profileId)),
    testRecipient: mail.enabled ? mail.recipient : null,
  };
}
