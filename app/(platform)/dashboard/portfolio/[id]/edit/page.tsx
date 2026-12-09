import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { UploadWorkForm } from "@/components/dashboard/portfolio/upload-work-form";
import { ensureCurrentProfile } from "@/lib/profiles";
import { getArtwork } from "@/lib/artworks-db";

export const metadata: Metadata = { title: "Edit Artwork" };

export default async function EditWorkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await ensureCurrentProfile();
  if (!profile) redirect(`/sign-in?redirect_url=/dashboard/portfolio/${id}/edit`);
  const work = await getArtwork(id, profile.userId);
  if (!work || work.artistId !== profile.userId || work.status === "sold") notFound();

  return (
    <div className="mx-auto max-w-[1220px] px-5 py-7 lg:px-8 lg:py-8">
      <UploadWorkForm userId={profile.userId} initial={work} />
    </div>
  );
}
