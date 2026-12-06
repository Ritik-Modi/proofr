import { PageHeader } from "@/components/shell/page-header";
import { Placeholder } from "@/components/shell/placeholder";

export default function DataPage() {
  return (
    <>
      <PageHeader
        title="Data"
        description="The hand-curated database of Indian startups and founders, with sources."
      />
      <Placeholder task="T3">Startup explorer with sources and email-confidence stats.</Placeholder>
    </>
  );
}
