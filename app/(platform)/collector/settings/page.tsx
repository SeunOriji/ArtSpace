import type { Metadata } from "next";
import { requireSignIn } from "@/lib/auth";
import { CollectorSettingsView } from "@/components/collector/collector-settings-view";

export const metadata: Metadata = {
  title: "Settings",
  description: "Choose which emails ArtSpace sends you.",
};

export default async function CollectorSettingsPage() {
  await requireSignIn("/collector/settings");
  return <CollectorSettingsView />;
}
