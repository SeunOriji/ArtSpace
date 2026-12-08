import type { Metadata } from "next";
import { DropsView } from "@/components/collector/drops/drops-view";

export const metadata: Metadata = {
  title: "Drops",
  description: "Limited-edition releases from verified artists, with reminders before they open.",
};

export default function CollectorDropsPage() {
  return <DropsView />;
}
