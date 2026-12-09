import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { DropsView } from "@/components/collector/drops/drops-view";
import { getLiveDrops } from "@/lib/drops";

export const metadata: Metadata = {
  title: "Drops",
  description: "Limited editions on sale now from artists on ArtSpace.",
};

export default async function CollectorDropsPage() {
  const { userId } = await auth();
  return <DropsView drops={await getLiveDrops(userId)} />;
}
