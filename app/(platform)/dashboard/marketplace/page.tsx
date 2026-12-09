import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { MarketplaceView } from "@/components/collector/marketplace/marketplace-view";
import { getListings } from "@/lib/listings";

export const metadata: Metadata = {
  title: "Marketplace",
  description: "Buy original African art with escrow-protected transactions.",
};

export default async function MarketplacePage() {
  const { userId } = await auth();
  return <MarketplaceView listings={await getListings(userId)} savedHref={null} />;
}
