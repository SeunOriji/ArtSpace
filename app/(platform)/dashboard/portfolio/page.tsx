import type { Metadata } from "next";
import { ProfileHeader } from "@/components/dashboard/portfolio/profile-header";
import { PortfolioGrid } from "@/components/dashboard/portfolio/portfolio-grid";
import { ensureCurrentProfile, isVerifiedArtist } from "@/lib/profiles";
import { editionLabel, getArtworksByArtist, MEDIUMS, type ArtworkRecord } from "@/lib/artworks-db";
import type { Work } from "@/components/dashboard/portfolio/work-card";

export const metadata: Metadata = {
  title: "My Portfolio",
  description: "Manage your artworks, commissions, and drafts.",
};

export default async function PortfolioPage() {
  const profile = await ensureCurrentProfile();
  const account = profile ?? null;
  const works = profile ? (await getArtworksByArtist(profile.userId, profile.userId)).map(toWork) : undefined;
  const verified = profile ? await isVerifiedArtist(profile.userId) : false;

  return (
    <div className="mx-auto max-w-[1220px] px-5 py-7 lg:px-8 lg:py-8">
      <ProfileHeader account={account} verified={verified} />
      <div className="mt-6">
        <PortfolioGrid works={works} />
      </div>
    </div>
  );
}

function toWork(w: ArtworkRecord): Work {
  const status =
    w.status === "draft" ? "draft" : w.status === "sold" ? "sold" : w.forSale ? "for-sale" : "showcase";
  return {
    id: w.id,
    title: w.title,
    medium: [w.materials || MEDIUMS[w.medium], w.dimensions].filter(Boolean).join(", ") || editionLabel(w),
    status,
    price: w.forSale && w.price ? w.price : undefined,
    limited: w.editionSize ? { sold: w.editionsSold, total: w.editionSize } : undefined,
    // The card adds the viewer's own like back on from the store.
    likes: w.likeCount - (w.likedByViewer ? 1 : 0),
    commentCount: w.commentCount,
    image: w.imageUrl,
    imageLarge: w.imageUrl,
    own: true,
  };
}
