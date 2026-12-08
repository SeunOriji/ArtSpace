import type { Metadata } from "next";
import { SavedView } from "@/components/collector/saved/saved-view";

export const metadata: Metadata = {
  title: "Saved",
  description: "Works you've saved from Discover and the Marketplace.",
};

export default function CollectorSavedPage() {
  return <SavedView />;
}
