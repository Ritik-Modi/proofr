import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { PeopleTable } from "@/components/people/people-table";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { computeMatches, hasMatches, listMatches } from "@/lib/people/store";
import { parseMatchFilters } from "@/lib/people/types";
import { getProfileState } from "@/lib/profile/store";
import { getOrCreateProfile } from "@/lib/session";

// Per-session data on every request.
export const dynamic = "force-dynamic";

export default async function PeoplePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await getOrCreateProfile();
  const { facts } = await getProfileState(profile.id);
  const confirmed = facts.filter((f) => f.confirmed).length;
  const unconfirmed = facts.length - confirmed;

  if (!confirmed) {
    return (
      <>
        <PageHeader title="People" description="Founders ranked by what you have in common, with the reason for each." />
        <Card className="max-w-xl border-dashed">
          <CardContent className="flex flex-col items-start gap-3 py-6">
            <Users className="size-6 text-muted-foreground" aria-hidden />
            <div>
              <p className="font-medium">Add your background to see your map</p>
              <p className="text-sm text-muted-foreground">
                Upload a CV (or try the sample) and confirm what we read. We rank founders only on facts you confirmed.
              </p>
            </div>
            <Button asChild>
              <Link href="/start">
                Go to Start <ArrowRight />
              </Link>
            </Button>
          </CardContent>
        </Card>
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
