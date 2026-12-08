import type { Metadata } from "next";
import { CollectionView } from "@/components/collector/collection/collection-view";

export const metadata: Metadata = {
  title: "My Collection",
  description: "The works you own, with certificates of authenticity and delivery status.",
};

export default function CollectorCollectionPage() {
  return <CollectionView />;
}
