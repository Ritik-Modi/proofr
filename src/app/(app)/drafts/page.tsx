import { PageHeader } from "@/components/shell/page-header";
import { Placeholder } from "@/components/shell/placeholder";

export default function DraftsPage() {
  return (
    <>
      <PageHeader
        title="Drafts"
        description="Review and edit each email, then send a test to yourself."
      />
      <Placeholder task="T5">Three-pane editor with facts used and test send to you.</Placeholder>
    </>
  );
}
