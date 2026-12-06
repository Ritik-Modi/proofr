import { PageHeader } from "@/components/shell/page-header";
import { StartFlow } from "@/components/start/start-flow";
import { getProfileState } from "@/lib/profile/store";
import { getOrCreateProfile } from "@/lib/session";

export const metadata = { title: "Add your background" };

export default async function StartPage() {
  const profile = await getOrCreateProfile();
  const state = await getProfileState(profile.id);

  return (
    <>
      <PageHeader
        step={{ n: 1, label: "Add background" }}
        title="Add your background"
        description="Upload a CV or type it in, answer a few questions, then confirm what we read. Nothing is used until you confirm it."
      />
      <StartFlow initial={state} />
    </>
  );
}
