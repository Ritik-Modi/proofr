import { PageHeader } from "@/components/shell/page-header";
import { StartFlow } from "@/components/start/start-flow";
import { getProfileState } from "@/lib/profile/store";
import { getOrCreateProfile } from "@/lib/session";

export default async function StartPage() {
  const profile = await getOrCreateProfile();
  const state = await getProfileState(profile.id);

  return (
    <>
      <PageHeader
        title="Add your background"
        description="Upload a CV or type it in, answer a few questions, then confirm what we read."
      />
      <StartFlow initial={state} />
    </>
  );
}
