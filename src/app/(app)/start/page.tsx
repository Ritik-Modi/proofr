import { PageHeader } from "@/components/shell/page-header";
import { Placeholder } from "@/components/shell/placeholder";
import { getOrCreateProfile } from "@/lib/session";

export default async function StartPage() {
  const profile = await getOrCreateProfile();

  return (
    <>
      <PageHeader
        title="Add your background"
        description="Upload a CV or type it in, answer a few questions, then confirm what we read."
      />
      <Placeholder task="T2">
        CV upload, questions and the &ldquo;What we read&rdquo; confirm screen. Your anonymous
        profile is ready (created {profile.createdAt.toLocaleDateString("en-IN")}).
      </Placeholder>
    </>
  );
}
