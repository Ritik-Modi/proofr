import { PageHeader } from "@/components/shell/page-header";
import { Placeholder } from "@/components/shell/placeholder";

export default function PeoplePage() {
  return (
    <>
      <PageHeader
        title="People"
        description="Founders ranked by what you have in common, with the reason for each."
      />
      <Placeholder task="T4">Ranked founders table, filters and the profile sheet.</Placeholder>
    </>
  );
}
