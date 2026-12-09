import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UploadWorkForm } from "@/components/dashboard/portfolio/upload-work-form";
import { ensureCurrentProfile } from "@/lib/profiles";

export const metadata: Metadata = {
  title: "Add Artwork",
  description: "Upload a new artwork and share the creative process behind it.",
};

export default async function NewWorkPage() {
  const profile = await ensureCurrentProfile();
  if (!profile) redirect("/sign-in?redirect_url=/dashboard/portfolio/new");

  return (
    <div className="mx-auto max-w-[1220px] px-5 py-7 lg:px-8 lg:py-8">
      <UploadWorkForm userId={profile.userId} />
    </div>
  );
}
