import { DraftsWorkspace } from "@/components/drafts/drafts-workspace";
import { PageHeader } from "@/components/shell/page-header";
import { countConfirmedFacts, getTestSendState, listDrafts } from "@/lib/drafts/store";
import type { DraftsResponse } from "@/lib/drafts/types";
import { getOrCreateProfile } from "@/lib/session";

export const metadata = { title: "Drafts" };

// Per-session data on every request.
export const dynamic = "force-dynamic";

export default async function DraftsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await getOrCreateProfile();
  const params = await searchParams;
  const person = Array.isArray(params.person) ? params.person[0] : params.person;
  const initial: DraftsResponse = {
    items: await listDrafts(profile.id),
    testSend: await getTestSendState(profile.id),
    confirmedFacts: await countConfirmedFacts(profile.id),
  };
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  return (
    <>
      <PageHeader
        step={{ n: 3, label: "Review and send" }}
        title="Drafts"
        description="Each email is built from what you and the founder have in common. Review it, edit it, then send a test to yourself."
      />
      <DraftsWorkspace initial={initial} personParam={person && uuid.test(person) ? person : null} />
    </>
  );
}
