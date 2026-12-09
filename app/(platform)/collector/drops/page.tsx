import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { DropsView } from "@/components/collector/drops/drops-view";
import { getDrops } from "@/lib/drops";

export const metadata: Metadata = {
  title: "Drops",
  description: "Limited editions on sale now, and timed drops coming soon, from artists on ArtSpace.",
};

export default async function CollectorDropsPage() {
  const { userId } = await auth();
  const { live, upcoming } = await getDrops(userId);
  return <DropsView drops={live} upcoming={upcoming} signedIn={Boolean(userId)} />;
}
