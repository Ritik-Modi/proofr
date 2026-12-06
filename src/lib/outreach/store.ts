// Database side of the pipeline. Server only. Every read and write is scoped
// by the session's profile id.
//
// Rows are created by T5 (drafts/store.ts): `outreach` with status `drafted`
// on the first draft, `test_sent` after a test send. From here on, every
// change appends one `outreach_events` row:
//   - status change (PATCH status or a status event): marked_sent, replied,
//     followed_up, meeting_booked, closed, no_response; payload {from, to,
//     text?, outcome?}.
//   - notes changed: `note` {field: "notes", text}.
//   - next step or its date changed: `next_step` {nextStep, nextStepOn}.
//   - a timeline note: `note` {text}.
// Nothing here sends email. "Mark sent" records what you did in your own
// mailbox.
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { drafts, matches, outreach, outreachEvents, people, startups } from "@/db/schema";
import { FOLLOW_UP_DAYS, POSTABLE_EVENTS, checkTransition, countByStatus, todayIn, type OutreachStatus } from "./status";
import type { OutreachDetail, OutreachItem, OutreachListResponse, PatchOutreachInput, PostEventInput } from "./types";
import { viewOutreach } from "./view";

export class OutreachError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

async function loadItems(profileId: string, now: Date, onlyId?: string): Promise<OutreachItem[]> {
  const db = getDb();
  const rows = await db
    .select({ o: outreach, person: people, startup: startups, rank: matches.rank, draftId: drafts.id })
    .from(outreach)
    .innerJoin(people, eq(outreach.personId, people.id))
    .innerJoin(startups, eq(people.startupId, startups.id))
    .leftJoin(matches, and(eq(matches.profileId, outreach.profileId), eq(matches.personId, outreach.personId)))
    .leftJoin(drafts, and(eq(drafts.profileId, outreach.profileId), eq(drafts.personId, outreach.personId)))
    .where(onlyId ? and(eq(outreach.profileId, profileId), eq(outreach.id, onlyId)) : eq(outreach.profileId, profileId))
    .orderBy(desc(outreach.updatedAt));
  if (!rows.length) return [];
  const events = await db
    .select({ outreachId: outreachEvents.outreachId, type: outreachEvents.type, createdAt: outreachEvents.createdAt, payload: outreachEvents.payload })
    .from(outreachEvents)
    .where(inArray(outreachEvents.outreachId, rows.map((r) => r.o.id)));

  return rows.map(({ o, person, startup, rank, draftId }) => ({
    id: o.id,
    personId: o.personId,
    storedStatus: o.status,
    notes: o.notes,
    nextStep: o.nextStep,
    nextStepOn: o.nextStepOn,
    updatedAt: o.updatedAt.toISOString(),
    createdAt: o.createdAt.toISOString(),
    draftId,
    rank,
    person: { fullName: person.fullName, role: person.role, isTechnical: person.isTechnical },
    startup: { name: startup.name, city: startup.city, website: startup.website },
    ...viewOutreach(o, events.filter((e) => e.outreachId === o.id), now),
  }));
}

export async function listOutreach(profileId: string, now = new Date()): Promise<OutreachListResponse> {
  const items = await loadItems(profileId, now);
  return { items, counts: countByStatus(items), today: todayIn(now), followUpDays: FOLLOW_UP_DAYS };
}

export async function getOutreachDetail(profileId: string, id: string, now = new Date()): Promise<OutreachDetail | null> {
  const [item] = await loadItems(profileId, now, id);
  if (!item) return null;
  const events = await getDb().select().from(outreachEvents).where(eq(outreachEvents.outreachId, id)).orderBy(desc(outreachEvents.createdAt), desc(outreachEvents.id));
  return { item, events: events.map((e) => ({ id: e.id, type: e.type, payload: e.payload, at: e.createdAt.toISOString() })) };
}

/** The status each person shows (follow-up rule applied), for badges on /people and /drafts. */
export async function outreachStatusByPerson(profileId: string, now = new Date()): Promise<Map<string, OutreachStatus>> {
  const items = await loadItems(profileId, now);
  return new Map(items.map((i) => [i.personId, i.status]));
}

async function lockRow(tx: Tx, profileId: string, id: string) {
  const [row] = await tx
    .select()
    .from(outreach)
    .where(and(eq(outreach.profileId, profileId), eq(outreach.id, id)))
    .for("update");
  if (!row) throw new OutreachError("No such outreach row.", 404);
  const events = await tx
    .select({ type: outreachEvents.type, createdAt: outreachEvents.createdAt, payload: outreachEvents.payload })
    .from(outreachEvents)
    .where(eq(outreachEvents.outreachId, id))
    .orderBy(asc(outreachEvents.createdAt));
  return { row, view: viewOutreach(row, events, new Date()) };
}

async function moveStatus(tx: Tx, id: string, from: OutreachStatus, to: OutreachStatus, extra: Record<string, unknown> = {}) {
  const check = checkTransition(from, to);
  if (!check.ok) throw new OutreachError(check.reason, 409);
  await tx.update(outreach).set({ status: check.to, updatedAt: new Date() }).where(eq(outreach.id, id));
  await tx.insert(outreachEvents).values({ outreachId: id, type: check.event, payload: { from, to: check.to, ...extra } });
}

/** PATCH: status, notes, next step and its date. Each real change appends its event. */
export async function updateOutreach(profileId: string, id: string, patch: PatchOutreachInput): Promise<OutreachDetail> {
  await getDb().transaction(async (tx) => {
    const { row, view } = await lockRow(tx, profileId, id);
    if (patch.status !== undefined && patch.status !== view.status) await moveStatus(tx, id, view.status, patch.status);

    if (patch.notes !== undefined && patch.notes !== row.notes) {
      await tx.update(outreach).set({ notes: patch.notes, updatedAt: new Date() }).where(eq(outreach.id, id));
      await tx.insert(outreachEvents).values({ outreachId: id, type: "note", payload: { field: "notes", text: patch.notes ?? "" } });
    }

    const nextStep = patch.nextStep !== undefined ? patch.nextStep : row.nextStep;
    const nextStepOn = patch.nextStepOn !== undefined ? patch.nextStepOn : row.nextStepOn;
    if (nextStep !== row.nextStep || nextStepOn !== row.nextStepOn) {
      await tx.update(outreach).set({ nextStep, nextStepOn, updatedAt: new Date() }).where(eq(outreach.id, id));
      await tx.insert(outreachEvents).values({ outreachId: id, type: "next_step", payload: { nextStep, nextStepOn } });
    }
  });
  return (await getOutreachDetail(profileId, id))!;
}

/** POST events: a timeline note, or a status event (Mark sent, Log reply, ...). */
export async function addOutreachEvent(profileId: string, id: string, input: PostEventInput): Promise<OutreachDetail> {
  await getDb().transaction(async (tx) => {
    const { view } = await lockRow(tx, profileId, id);
    const to = POSTABLE_EVENTS[input.type];
    if (to === null) {
      await tx.insert(outreachEvents).values({ outreachId: id, type: "note", payload: { text: input.text ?? "" } });
      await tx.update(outreach).set({ updatedAt: new Date() }).where(eq(outreach.id, id));
      return;
    }
    await moveStatus(tx, id, view.status, to, {
      ...(input.text ? { text: input.text } : {}),
      ...(input.outcome ? { outcome: input.outcome } : {}),
    });
  });
  return (await getOutreachDetail(profileId, id))!;
}
