// Database side of drafts and test sends. Server only. Every read and write
// is scoped by the session's profile id.
//
// Rows written:
//   - drafts: one live draft per (profile, person), upserted on generate.
//   - outreach: created with status `drafted` the first time a person is
//     drafted; moved to `test_sent` after a successful test send (only from
//     `drafted`/`test_sent`, so a test never moves a later status backwards).
//   - outreach_events: `drafted` (generate/regenerate), `edited` (PATCH),
//     `test_sent` (payload: transport, messageId, previewUrl, recipient).
import { and, asc, count, desc, eq, gt, inArray, isNotNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { drafts, emailCandidates, matches, outreach, outreachEvents, people, profileFacts, profiles, startups } from "@/db/schema";
import { DEFAULT_OLLAMA_MODEL, generateDraft } from "@/lib/draft";
import { prepareFacts } from "@/lib/match";
import { DAILY_TEST_SEND_LIMIT, readMailConfig, testSendStatus, type Blocklist, type RecordedSend, type SendDeps } from "@/lib/mail";
import { outreachStatusByPerson } from "@/lib/outreach/store";
import { computeMatches, hasMatches } from "@/lib/people/store";
import type { CreateDraftsResponse, DraftDTO, TestSendState } from "./types";

export class DraftError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function confirmedFacts(profileId: string) {
  return prepareFacts(
    await getDb()
      .select({ kind: profileFacts.kind, value: profileFacts.value, normalized: profileFacts.normalized, confirmed: profileFacts.confirmed })
      .from(profileFacts)
      .where(eq(profileFacts.profileId, profileId))
      .orderBy(asc(profileFacts.createdAt), asc(profileFacts.id)),
  );
}

export async function countConfirmedFacts(profileId: string): Promise<number> {
  return getDb().$count(profileFacts, and(eq(profileFacts.profileId, profileId), eq(profileFacts.confirmed, true)));
}

/** Generates (or keeps) drafts for the given founders, or the top N ranked ones. */
export async function createDrafts(
  profileId: string,
  input: { personIds?: string[]; top?: number; regenerate: boolean },
): Promise<CreateDraftsResponse> {
  const db = getDb();
  const facts = await confirmedFacts(profileId);
  if (!facts.length) throw new DraftError("Confirm your facts on Start first: drafts use confirmed facts only.", 409);
  if (!(await hasMatches(profileId))) await computeMatches(profileId);

  let personIds = input.personIds ?? [];
  if (input.top) {
    const top = await db
      .select({ personId: matches.personId })
      .from(matches)
      .where(eq(matches.profileId, profileId))
      .orderBy(asc(matches.rank))
      .limit(input.top);
    personIds = top.map((r) => r.personId);
  }
  personIds = [...new Set(personIds)];

  const rows = await db
    .select({ person: people, startup: startups })
    .from(people)
    .innerJoin(startups, eq(people.startupId, startups.id))
    .where(inArray(people.id, personIds));
  if (rows.length !== personIds.length) throw new DraftError("Unknown person id.", 404);

  const [profile] = await db.select({ fullName: profiles.fullName }).from(profiles).where(eq(profiles.id, profileId));
  const matchRows = await db
    .select()
    .from(matches)
    .where(and(eq(matches.profileId, profileId), inArray(matches.personId, personIds)));
  const existing = await db
    .select({ id: drafts.id, personId: drafts.personId })
    .from(drafts)
    .where(and(eq(drafts.profileId, profileId), inArray(drafts.personId, personIds)));

  const ollama = { url: process.env.OLLAMA_URL || undefined, model: process.env.OLLAMA_MODEL || DEFAULT_OLLAMA_MODEL };
  let created = 0;
  let regenerated = 0;
  let kept = 0;
  const ids: string[] = [];

  for (const personId of personIds) {
    const { person, startup } = rows.find((r) => r.person.id === personId)!;
    const had = existing.find((d) => d.personId === personId);
    if (had && !input.regenerate) {
      kept++;
      ids.push(had.id);
      continue;
    }
    const match = matchRows.find((m) => m.personId === personId);
    const draft = await generateDraft(
      {
        sender: { fullName: profile?.fullName ?? null },
        facts,
        person: { fullName: person.fullName, firstName: person.firstName },
        startup: {
          name: startup.name,
          oneLiner: startup.oneLiner,
          sectors: startup.sectors,
          stage: startup.stage,
          hiringSignal: startup.hiringSignal,
          sources: startup.sources,
        },
        reasonEvidence: match?.reasonEvidence ?? [],
        evidence: match?.evidence ?? [],
      },
      ollama,
    );

    await db.transaction(async (tx) => {
      const values = {
        subject: draft.subject,
        body: draft.body,
        factsUsed: draft.factsUsed,
        generator: draft.generator,
        edited: false,
        updatedAt: new Date(),
      };
      const [row] = await tx
        .insert(drafts)
        .values({ profileId, personId, ...values })
        .onConflictDoUpdate({ target: [drafts.profileId, drafts.personId], set: values })
        .returning({ id: drafts.id });
      ids.push(row.id);
      await tx.insert(outreach).values({ profileId, personId, status: "drafted" }).onConflictDoNothing({ target: [outreach.profileId, outreach.personId] });
      const [o] = await tx
        .select({ id: outreach.id })
        .from(outreach)
        .where(and(eq(outreach.profileId, profileId), eq(outreach.personId, personId)));
      await tx.insert(outreachEvents).values({
        outreachId: o.id,
        type: "drafted",
        payload: {
          draftId: row.id,
          generator: draft.generator,
          regenerated: Boolean(had),
          factsUsed: draft.factsUsed.length,
          ...(draft.rewriteNote ? { rewriteNote: draft.rewriteNote } : {}),
        },
      });
      await tx.update(outreach).set({ updatedAt: new Date() }).where(eq(outreach.id, o.id));
    });
    if (had) regenerated++;
    else created++;
  }

  const all = await listDrafts(profileId);
  return { items: ids.map((id) => all.find((d) => d.id === id)!).filter(Boolean), created, regenerated, kept };
}

/** All drafts of this profile, best-ranked founder first. */
export async function listDrafts(profileId: string, onlyId?: string): Promise<DraftDTO[]> {
  const db = getDb();
  const rows = await db
    .select({ draft: drafts, person: people, startup: startups, match: matches, outreach })
    .from(drafts)
    .innerJoin(people, eq(drafts.personId, people.id))
    .innerJoin(startups, eq(people.startupId, startups.id))
    .leftJoin(matches, and(eq(matches.profileId, drafts.profileId), eq(matches.personId, drafts.personId)))
    .leftJoin(outreach, and(eq(outreach.profileId, drafts.profileId), eq(outreach.personId, drafts.personId)))
    .where(onlyId ? and(eq(drafts.profileId, profileId), eq(drafts.id, onlyId)) : eq(drafts.profileId, profileId))
    .orderBy(sql`${matches.rank} asc nulls last`, desc(drafts.updatedAt));

  const outreachIds = rows.flatMap((r) => (r.outreach ? [r.outreach.id] : []));
  const sends = outreachIds.length
    ? await db
        .select()
        .from(outreachEvents)
        .where(and(inArray(outreachEvents.outreachId, outreachIds), eq(outreachEvents.type, "test_sent")))
        .orderBy(desc(outreachEvents.createdAt))
    : [];

  // The status as you see it (a sent email with no reply after 5 days reads as follow_up_due).
  const statuses = outreachIds.length ? await outreachStatusByPerson(profileId) : new Map();

  return rows.map(({ draft, person, startup, match, outreach: o }) => {
    const last = o ? sends.find((s) => s.outreachId === o.id) : undefined;
    const p = (last?.payload ?? {}) as { transport?: string; messageId?: string; previewUrl?: string | null };
    return {
      id: draft.id,
      personId: person.id,
      subject: draft.subject,
      body: draft.body,
      factsUsed: draft.factsUsed,
      generator: draft.generator,
      edited: draft.edited,
      updatedAt: draft.updatedAt.toISOString(),
      outreach: o ? { id: o.id, status: statuses.get(person.id) ?? o.status } : null,
      lastTestSend: last
        ? { at: last.createdAt.toISOString(), transport: p.transport ?? "unknown", messageId: p.messageId ?? null, previewUrl: p.previewUrl ?? null }
        : null,
      person: { fullName: person.fullName, firstName: person.firstName, role: person.role, isTechnical: person.isTechnical },
      startup: {
        name: startup.name,
        website: startup.website,
        city: startup.city,
        stage: startup.stage,
        sectors: startup.sectors,
        oneLiner: startup.oneLiner,
        hiringSignal: startup.hiringSignal,
      },
      match: match ? { rank: match.rank, score: match.score, reason: match.reason, reasonEvidence: match.reasonEvidence } : null,
    };
  });
}

export async function getDraft(profileId: string, draftId: string): Promise<DraftDTO | null> {
  return (await listDrafts(profileId, draftId))[0] ?? null;
}

/** Saves an edit; adds an `edited` event only when something changed. */
export async function updateDraft(profileId: string, draftId: string, patch: { subject?: string; body?: string }): Promise<DraftDTO | null> {
  const db = getDb();
  const [current] = await db
    .select()
    .from(drafts)
    .where(and(eq(drafts.profileId, profileId), eq(drafts.id, draftId)));
  if (!current) return null;
  const fields = (["subject", "body"] as const).filter((k) => patch[k] !== undefined && patch[k] !== current[k]);
  if (fields.length) {
    await db.transaction(async (tx) => {
      await tx
        .update(drafts)
        .set({ ...Object.fromEntries(fields.map((k) => [k, patch[k]])), edited: true, updatedAt: new Date() })
        .where(eq(drafts.id, draftId));
      const [o] = await tx
        .select({ id: outreach.id })
        .from(outreach)
        .where(and(eq(outreach.profileId, profileId), eq(outreach.personId, current.personId)));
      if (o) {
        await tx.insert(outreachEvents).values({ outreachId: o.id, type: "edited", payload: { draftId, fields } });
        await tx.update(outreach).set({ updatedAt: new Date() }).where(eq(outreach.id, o.id));
      }
    });
  }
  return getDraft(profileId, draftId);
}

// ---------- test send (deps for lib/mail sendTestEmail) ----------

async function countSentInLast24h(profileId: string): Promise<number> {
  const [row] = await getDb()
    .select({ n: count() })
    .from(outreachEvents)
    .innerJoin(outreach, eq(outreachEvents.outreachId, outreach.id))
    .where(
      and(
        eq(outreach.profileId, profileId),
        eq(outreachEvents.type, "test_sent"),
        gt(outreachEvents.createdAt, sql`now() - interval '24 hours'`),
      ),
    );
  return row?.n ?? 0;
}

/** Every startup domain and every known founder or company address in the database. */
async function loadBlocklist(): Promise<Blocklist> {
  const db = getDb();
  const s = await db.select({ domain: startups.domain, website: startups.website, generic: startups.genericEmail }).from(startups);
  const pe = await db.select({ email: people.publicEmail }).from(people).where(isNotNull(people.publicEmail));
  const ec = await db.select({ address: emailCandidates.address }).from(emailCandidates);
  return {
    startupDomains: s.flatMap((r) => [r.domain, r.website]),
    addresses: [...s.flatMap((r) => (r.generic ? [r.generic] : [])), ...pe.map((r) => r.email!), ...ec.map((r) => r.address)],
  };
}

async function loadDraftForSend(profileId: string, draftId: string) {
  const [row] = await getDb()
    .select({ id: drafts.id, subject: drafts.subject, body: drafts.body, fullName: people.fullName, startupName: startups.name })
    .from(drafts)
    .innerJoin(people, eq(drafts.personId, people.id))
    .innerJoin(startups, eq(people.startupId, startups.id))
    .where(and(eq(drafts.profileId, profileId), eq(drafts.id, draftId)));
  return row ? { id: row.id, subject: row.subject, body: row.body, person: { fullName: row.fullName }, startup: { name: row.startupName } } : null;
}

async function recordSend(send: RecordedSend) {
  const db = getDb();
  await db.transaction(async (tx) => {
    const [d] = await tx.select({ personId: drafts.personId }).from(drafts).where(eq(drafts.id, send.draftId));
    await tx.insert(outreach).values({ profileId: send.profileId, personId: d.personId, status: "test_sent" }).onConflictDoNothing({ target: [outreach.profileId, outreach.personId] });
    const [o] = await tx
      .select()
      .from(outreach)
      .where(and(eq(outreach.profileId, send.profileId), eq(outreach.personId, d.personId)));
    await tx
      .update(outreach)
      .set({ status: o.status === "drafted" ? "test_sent" : o.status, updatedAt: new Date() })
      .where(eq(outreach.id, o.id));
    await tx.insert(outreachEvents).values({
      outreachId: o.id,
      type: "test_sent",
      payload: { draftId: send.draftId, transport: send.transport, messageId: send.messageId, previewUrl: send.previewUrl, recipient: send.recipient, subject: send.subject },
    });
  });
}

export function testSendDeps(): SendDeps {
  return { env: process.env, loadDraft: loadDraftForSend, loadBlocklist, countSentInLast24h, recordSend };
}

export async function getTestSendState(profileId: string): Promise<TestSendState> {
  return { ...testSendStatus(readMailConfig(process.env)), sentToday: await countSentInLast24h(profileId), limit: DAILY_TEST_SEND_LIMIT };
}
