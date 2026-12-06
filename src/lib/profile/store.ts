// Reads and writes the current profile and its facts (the "What we read" list).
// Server only. Every query is scoped by profile id, which comes from the
// session cookie, so one session can never touch another's facts.
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { profileFacts, profiles } from "@/db/schema";
import { normalizeFact, type ParsedFact } from "@/lib/cv";
import type { Profile } from "@/lib/session";
import type { FactEdits, ProfileState } from "./types";

type Source = "cv" | "answer";

export async function getProfileState(profileId: string): Promise<ProfileState> {
  const db = getDb();
  const [profile] = await db.select().from(profiles).where(eq(profiles.id, profileId));
  const facts = await db
    .select({
      id: profileFacts.id,
      kind: profileFacts.kind,
      value: profileFacts.value,
      normalized: profileFacts.normalized,
      source: profileFacts.source,
      confirmed: profileFacts.confirmed,
    })
    .from(profileFacts)
    .where(eq(profileFacts.profileId, profileId))
    .orderBy(asc(profileFacts.createdAt), asc(profileFacts.id));
  return {
    profile: {
      fullName: profile.fullName,
      headline: profile.headline,
      city: profile.city,
      cvFilename: profile.cvFilename,
      hasCv: Boolean(profile.cvText),
      answers: profile.answers ?? null,
      onboardedAt: profile.onboardedAt?.toISOString() ?? null,
    },
    facts,
  };
}

/**
 * Replaces all facts that came from one source (a new CV replaces the old CV's
 * facts; new answers replace old answers). Facts you added by hand are kept,
 * and parsed facts that duplicate a hand-added one are skipped.
 */
async function replaceSourceFacts(profileId: string, source: Source, facts: ParsedFact[]) {
  const db = getDb();
  await db.transaction(async (tx) => {
    await tx
      .delete(profileFacts)
      .where(and(eq(profileFacts.profileId, profileId), eq(profileFacts.source, source)));
    const manual = await tx
      .select({ kind: profileFacts.kind, normalized: profileFacts.normalized })
      .from(profileFacts)
      .where(and(eq(profileFacts.profileId, profileId), eq(profileFacts.source, "manual")));
    const taken = new Set(manual.map((f) => `${f.kind}:${f.normalized}`));
    // created_at is staggered by 1 ms so facts keep the order the parser found them in.
    const base = Date.now();
    const rows = facts
      .filter((f) => !taken.has(`${f.kind}:${f.normalized}`))
      .map((f, i) => ({ ...f, profileId, source, confirmed: false, createdAt: new Date(base + i) }));
    if (rows.length) await tx.insert(profileFacts).values(rows);
  });
}

export async function saveCv(
  profile: Profile,
  cv: { text: string; filename: string | null; fullName?: string; headline?: string; city?: string; facts: ParsedFact[] },
) {
  await getDb()
    .update(profiles)
    .set({
      cvText: cv.text,
      cvFilename: cv.filename,
      // Keep anything already known if this CV doesn't say.
      fullName: cv.fullName ?? profile.fullName,
      headline: cv.headline ?? profile.headline,
      city: cv.city ?? profile.city,
    })
    .where(eq(profiles.id, profile.id));
  await replaceSourceFacts(profile.id, "cv", cv.facts);
}

export async function saveAnswers(profileId: string, answers: Record<string, unknown>, facts: ParsedFact[]) {
  await getDb().update(profiles).set({ answers }).where(eq(profiles.id, profileId));
  await replaceSourceFacts(profileId, "answer", facts);
}

/** Add, edit, remove and/or confirm facts. Any change marks the edited facts unconfirmed. */
export async function applyFactEdits(profileId: string, edits: FactEdits) {
  const db = getDb();
  await db.transaction(async (tx) => {
    const mine = (ids: string[]) => and(eq(profileFacts.profileId, profileId), inArray(profileFacts.id, ids));
    if (edits.remove.length) await tx.delete(profileFacts).where(mine(edits.remove));
    for (const { id, value } of edits.update) {
      const [row] = await tx.select({ kind: profileFacts.kind }).from(profileFacts).where(mine([id]));
      if (!row) continue;
      const fact = normalizeFact(row.kind, value);
      await tx
        .update(profileFacts)
        .set({ value: fact.value, normalized: fact.normalized, confirmed: false })
        .where(mine([id]));
    }
    if (edits.add.length) {
      const existing = await tx
        .select({ kind: profileFacts.kind, normalized: profileFacts.normalized })
        .from(profileFacts)
        .where(eq(profileFacts.profileId, profileId));
      const taken = new Set(existing.map((f) => `${f.kind}:${f.normalized}`));
      const rows = edits.add
        .map(({ kind, value }) => normalizeFact(kind, value))
        .filter((f) => f.normalized && !taken.has(`${f.kind}:${f.normalized}`))
        .map((f) => ({ ...f, profileId, source: "manual" as const, confirmed: false }));
      if (rows.length) await tx.insert(profileFacts).values(rows);
    }
    if (edits.confirm) {
      await tx.update(profileFacts).set({ confirmed: true }).where(eq(profileFacts.profileId, profileId));
      await tx.update(profiles).set({ onboardedAt: new Date() }).where(eq(profiles.id, profileId));
    }
  });
}
