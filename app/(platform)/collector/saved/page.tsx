import type { Metadata } from "next";
import { requireSignIn } from "@/lib/auth";
import { SavedView, type SavedShowcase } from "@/components/collector/saved/saved-view";
import { getSavedArtworks } from "@/lib/artworks-db";
import { toListing } from "@/lib/listings";
import type { CollectorWork } from "@/lib/collector-works";

export const metadata: Metadata = {
  title: "Saved",
  description: "Works you've saved from Discover and the Marketplace.",
};

export default async function CollectorSavedPage() {
  const userId = await requireSignIn("/collector/saved");
  const works = await getSavedArtworks(userId);
  const listings: CollectorWork[] = [];
  const showcase: SavedShowcase[] = [];
  for (const w of works) {
    const listing = toListing(w);
    if (listing) listings.push(listing);
    else
      showcase.push({
        id: w.id,
        title: w.title,
        artist: w.artistName,
        image: w.imageUrl,
        note: w.status === "sold" || (w.editionSize !== null && w.editionsSold >= w.editionSize) ? "Sold" : "Not for sale",
      });
  }

  return <SavedView listings={listings} showcase={showcase} />;
}
