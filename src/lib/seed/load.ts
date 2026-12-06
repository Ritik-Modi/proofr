// Writes the validated seed into Postgres. Idempotent: startups are upserted
// by slug, founders are matched by name within their startup (so their ids,
// and any matches/drafts/outreach that point at them, survive a re-seed), and
// each founder's experiences are replaced. Founders removed from the JSON are
// deleted. Startups removed from the JSON are reported, not deleted.
import { and, eq, notInArray } from "drizzle-orm";
import type { Db } from "@/db";
import { experiences, people, startups } from "@/db/schema";
import { toRows } from "./normalize";
import type { SeedStartup } from "./schema";

export type SeedReport = {
  startups: { inserted: number; updated: number };
  people: { inserted: number; updated: number; deleted: number };
  experiences: number;
  /** Slugs in the database that are no longer in the seed file. */
  orphanSlugs: string[];
};

export async function loadSeed(db: Db, list: SeedStartup[]): Promise<SeedReport> {
  const report: SeedReport = {
    startups: { inserted: 0, updated: 0 },
    people: { inserted: 0, updated: 0, deleted: 0 },
    experiences: 0,
    orphanSlugs: [],
  };

  await db.transaction(async (tx) => {
    const existingSlugs = new Set(
      (await tx.select({ slug: startups.slug }).from(startups)).map((r) => r.slug),
    );

    for (const entry of list) {
      const { startup, people: founders } = toRows(entry);
      const [row] = await tx
        .insert(startups)
        .values(startup)
        .onConflictDoUpdate({ target: startups.slug, set: startup })
        .returning({ id: startups.id });
      const startupId = row!.id;
      if (existingSlugs.has(startup.slug)) report.startups.updated++;
      else report.startups.inserted++;

      const current = await tx
        .select({ id: people.id, fullName: people.fullName })
        .from(people)
        .where(eq(people.startupId, startupId));
      const byName = new Map(current.map((p) => [p.fullName.toLowerCase(), p.id]));
      const keptIds: string[] = [];

      for (const { experiences: exps, ...person } of founders) {
        let personId = byName.get(person.fullName.toLowerCase());
        if (personId) {
          await tx.update(people).set(person).where(eq(people.id, personId));
          report.people.updated++;
        } else {
          const [inserted] = await tx
            .insert(people)
            .values({ ...person, startupId })
            .returning({ id: people.id });
          personId = inserted!.id;
          report.people.inserted++;
        }
        keptIds.push(personId);

        await tx.delete(experiences).where(eq(experiences.personId, personId));
        if (exps.length) {
          await tx.insert(experiences).values(exps.map((e) => ({ ...e, personId: personId! })));
          report.experiences += exps.length;
        }
      }

      const removed = await tx
        .delete(people)
        .where(
          keptIds.length
            ? and(eq(people.startupId, startupId), notInArray(people.id, keptIds))
            : eq(people.startupId, startupId),
        )
        .returning({ id: people.id });
      report.people.deleted += removed.length;
    }

    const seedSlugs = list.map((s) => s.slug);
    if (seedSlugs.length) {
      report.orphanSlugs = (
        await tx
          .select({ slug: startups.slug })
          .from(startups)
          .where(notInArray(startups.slug, seedSlugs))
      ).map((r) => r.slug);
    }
  });

  return report;
}

