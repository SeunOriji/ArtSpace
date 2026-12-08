import type { Metadata } from "next";
import { ProfileHeader } from "@/components/dashboard/portfolio/profile-header";
import { PortfolioGrid } from "@/components/dashboard/portfolio/portfolio-grid";
import { ensureCurrentProfile } from "@/lib/profiles";

export const metadata: Metadata = {
  title: "My Portfolio",
  description: "Manage your artworks, commissions, and drafts.",
};

export default async function PortfolioPage() {
  const profile = await ensureCurrentProfile();
  const account = profile
    ? {
        userId: profile.userId,
        username: profile.username,
        displayName: profile.displayName,
        bio: profile.bio,
        avatarUrl: profile.avatarUrl,
      }
    : null;

  return (
    <div className="mx-auto max-w-[1220px] px-5 py-7 lg:px-8 lg:py-8">
      <ProfileHeader account={account} />
      <div className="mt-6">
        <PortfolioGrid />
      </div>
    </div>
  );
}
