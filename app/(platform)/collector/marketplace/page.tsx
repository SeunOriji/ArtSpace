import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { MarketplaceView } from "@/components/collector/marketplace/marketplace-view";
import { getListings } from "@/lib/listings";

export const metadata: Metadata = {
  title: "Marketplace",
  description: "Verified original African art — escrow-protected, with insured shipping.",
};

export default async function CollectorMarketplacePage() {
  const { userId } = await auth();
  return <MarketplaceView listings={await getListings(userId)} />;
}
