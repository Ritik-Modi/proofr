import Link from "next/link";
import { Users } from "lucide-react";
import { PeopleTable } from "@/components/people/people-table";
import { EmptyState } from "@/components/shell/empty-state";
import { PageHeader } from "@/components/shell/page-header";
import { computeMatches, hasMatches, listMatches } from "@/lib/people/store";
import { parseMatchFilters } from "@/lib/people/types";
import { getProfileState } from "@/lib/profile/store";
import { getOrCreateProfile } from "@/lib/session";

export const metadata = { title: "People" };

// Per-session data on every request.
export const dynamic = "force-dynamic";

const STEP = { n: 2, label: "Find founders" };

export default async function PeoplePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await getOrCreateProfile();
  const { facts } = await getProfileState(profile.id);
  const confirmed = facts.filter((f) => f.confirmed).length;
  const unconfirmed = facts.length - confirmed;

  if (!confirmed) {
    return (
      <>
        <PageHeader
          step={STEP}
          title="People"
          description="Founders ranked by what you have in common, with the reason for each."
        />
        <EmptyState icon={Users} title="Add your background to see your map" action={{ href: "/start", label: "Go to Start" }}>
          Upload a CV (or try the sample) and confirm what we read. We rank founders only on facts you confirmed.
        </EmptyState>
      </>
    );
  }

  // First visit after confirming elsewhere (or after a re-seed): rank now, it takes milliseconds.
  if (!(await hasMatches(profile.id))) await computeMatches(profile.id);
  const data = await listMatches(profile.id, parseMatchFilters(await searchParams));
  const shown = data.items.length === data.total ? "" : ` (${data.items.length} shown)`;

  return (
    <>
      <PageHeader
        step={STEP}
        title={`${data.total} founders ranked for you${shown}`}
        description={`Ranked by what you have in common, from ${confirmed} confirmed facts. Click a row for the profile and the source of each connection.`}
      />
      {unconfirmed > 0 && (
        <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {unconfirmed} new or edited facts are not confirmed yet, so they are not used.{" "}
          <Link href="/start" className="font-medium underline">
            Confirm them on Start
          </Link>
          .
        </p>
      )}
      <PeopleTable data={data} />
    </>
  );
}
