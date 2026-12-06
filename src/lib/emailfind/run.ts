// `pnpm emails:find`: runs the finder over every founder in the database and
// upserts `email_candidates`. Server only. DNS lookups only, one per domain,
// paced; it never opens an SMTP connection (Reacher is not called here).
// Idempotent: re-running updates rows in place and removes candidates a
// founder no longer has (e.g. after a name fix in the seed).
import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { emailCandidates, people, startups } from "@/db/schema";
import { inferDomainFormats, type PublishedAddress } from "./corroborate";
import { findCandidates, type FoundCandidate } from "./find";
import { lookupMxAll, type MxResolver, type MxResult } from "./mx";
import { parseName } from "./names";
import { emailStats, type EmailStats } from "./stats";

export type RunOptions = { resolve?: MxResolver; delayMs?: number; now?: Date; log?: (line: string) => void };

export type RunSummary = {
  founders: number;
  skippedOptOut: number;
  published: number;
  corroboratedDomains: number;
  mx: Map<string, MxResult>;
  written: number;
  removed: number;
  stats: EmailStats;
};

export async function runEmailFinder(db: Db, opts: RunOptions = {}): Promise<RunSummary> {
  const log = opts.log ?? (() => {});
  const now = opts.now ?? new Date();
  const rows = await db
    .select({ person: people, domain: startups.domain })
    .from(people)
    .innerJoin(startups, eq(people.startupId, startups.id));

  const published: PublishedAddress[] = rows
    .filter((r) => r.person.publicEmail)
    .map((r) => ({
      address: r.person.publicEmail!,
      name: parseName(r.person.fullName, { first: r.person.firstName, last: r.person.lastName }),
      sourceUrl: r.person.publicUrls.company_page ?? null,
    }));
  const formats = inferDomainFormats(published);

  const domains = [...new Set(rows.map((r) => r.domain.toLowerCase().replace(/^www\./, "")))].sort();
  log(`MX lookups: ${domains.length} domains, one at a time…`);
  const mx = await lookupMxAll(domains, { resolve: opts.resolve, delayMs: opts.delayMs ?? 300 });

  const active = rows.filter((r) => !r.person.optOut);
  const found = active.map((r) => {
    const domain = r.domain.toLowerCase().replace(/^www\./, "");
    const candidates: FoundCandidate[] = findCandidates(
      {
        fullName: r.person.fullName,
        firstName: r.person.firstName,
        lastName: r.person.lastName,
        domain,
        publicEmail: r.person.publicEmail,
        publicEmailSource: r.person.publicUrls.company_page ?? null,
      },
      { mx: mx.get(domain), format: formats.get(domain) },
    );
    return { personId: r.person.id, domain, candidates };
  });

  let written = 0;
  let removed = 0;
  await db.transaction(async (tx) => {
    const optOutIds = rows.filter((r) => r.person.optOut).map((r) => r.person.id);
    if (optOutIds.length) {
      removed += (await tx.delete(emailCandidates).where(inArray(emailCandidates.personId, optOutIds)).returning({ id: emailCandidates.id })).length;
    }
    for (const f of found) {
      const addresses = f.candidates.map((c) => c.address);
      const stale = await tx
        .delete(emailCandidates)
        .where(addresses.length ? and(eq(emailCandidates.personId, f.personId), notInArray(emailCandidates.address, addresses)) : eq(emailCandidates.personId, f.personId))
        .returning({ id: emailCandidates.id });
      removed += stale.length;
      if (!f.candidates.length) continue;
      const values = f.candidates.map((c) => ({
        personId: f.personId,
        address: c.address,
        pattern: c.pattern,
        origin: c.origin,
        mxOk: c.mxOk,
        mxProvider: c.mxProvider,
        smtpResult: c.smtpResult,
        confidence: c.confidence,
        evidence: c.evidence,
        checkedAt: now,
      }));
      await tx
        .insert(emailCandidates)
        .values(values)
        .onConflictDoUpdate({
          target: [emailCandidates.personId, emailCandidates.address],
          set: {
            pattern: sqlExcluded("pattern"),
            origin: sqlExcluded("origin"),
            mxOk: sqlExcluded("mx_ok"),
            mxProvider: sqlExcluded("mx_provider"),
            smtpResult: sqlExcluded("smtp_result"),
            confidence: sqlExcluded("confidence"),
            evidence: sqlExcluded("evidence"),
            checkedAt: sqlExcluded("checked_at"),
          },
        });
      written += values.length;
    }
  });

  const stats = emailStats(
    found.flatMap((f) =>
      f.candidates.map((c) => ({ personId: f.personId, domain: f.domain, confidence: c.confidence, mxProvider: c.mxProvider, smtpResult: c.smtpResult })),
    ),
  );
  return {
    founders: active.length,
    skippedOptOut: rows.length - active.length,
    published: found.filter((f) => f.candidates.some((c) => c.origin === "public_page")).length,
    corroboratedDomains: formats.size,
    mx,
    written,
    removed,
    stats,
  };
}

/** `excluded.<column>` in ON CONFLICT DO UPDATE: the value from the row we tried to insert. */
function sqlExcluded(column: string) {
  return sql.raw(`excluded.${column}`);
}
