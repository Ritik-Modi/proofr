// Anonymous session → profile (PLAN.md D8). No auth: src/proxy.ts makes sure
// every request carries a random session id cookie, and each session id owns
// exactly one row in `profiles`. Hosted reviewers therefore never see each
// other's data.
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { SESSION_COOKIE, isValidSessionId } from "./session-id";

export type Profile = typeof profiles.$inferSelect;

/** The current request's session id. The proxy guarantees one is present. */
export async function getSessionId(): Promise<string> {
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!isValidSessionId(value)) {
    throw new Error("Missing session cookie; is src/proxy.ts running for this route?");
  }
  return value;
}

/** Returns the profile for this session, creating an empty one on first use. */
export async function getOrCreateProfile(): Promise<Profile> {
  const sessionId = await getSessionId();
  const db = getDb();
  await db.insert(profiles).values({ sessionId }).onConflictDoNothing({ target: profiles.sessionId });
  const [profile] = await db.select().from(profiles).where(eq(profiles.sessionId, sessionId));
  return profile;
}
