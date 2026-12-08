import type { Metadata } from "next";
import { requireSignIn } from "@/lib/auth";
import { SavedView } from "@/components/collector/saved/saved-view";

export const metadata: Metadata = {
  title: "Saved",
  description: "Works you've saved from Discover and the Marketplace.",
};

export default async function CollectorSavedPage() {
  await requireSignIn("/collector/saved");

  return <SavedView />;
}
