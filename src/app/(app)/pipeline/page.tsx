import { PipelineBoard } from "@/components/pipeline/pipeline-board";
import { PageHeader } from "@/components/shell/page-header";
import { listOutreach } from "@/lib/outreach/store";
import { getOrCreateProfile } from "@/lib/session";

export const metadata = { title: "Pipeline" };

// Per-session data on every request (and the follow-up rule reads "now").
export const dynamic = "force-dynamic";

export default async function PipelinePage() {
  const profile = await getOrCreateProfile();
  const data = await listOutreach(profile.id);
  const n = data.items.length;

  return (
    <>
      <PageHeader
        step={{ n: 4, label: "Track" }}
        title={n ? `Pipeline: ${n} founder${n > 1 ? "s" : ""}` : "Pipeline"}
        description="Who you contacted and what happened next. Click a card for notes, the next step and the timeline."
      />
      <PipelineBoard initial={data} />
    </>
  );
}
