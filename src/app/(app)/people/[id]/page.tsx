import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { PersonProfile } from "@/components/people/person-profile";
import { getPersonDetail } from "@/lib/people/store";
import { getOrCreateProfile } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const profile = await getOrCreateProfile();
  const detail = await getPersonDetail(profile.id, id);
  if (!detail) notFound();

  return (
    <div className="max-w-3xl">
      <Link href="/people" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All people
      </Link>
      <PersonProfile detail={detail} />
    </div>
  );
}
