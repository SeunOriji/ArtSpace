import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { AnalyticsView } from "@/components/dashboard/analytics/analytics-view";
import { getArtistAnalytics } from "@/lib/artist-analytics";

export const metadata: Metadata = {
  title: "Analytics",
  description: "Likes, comments, sales and commission revenue on your work.",
};

export default async function AnalyticsPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  return (
    <div className="px-5 py-7 lg:px-8 lg:py-8">
      <AnalyticsView data={await getArtistAnalytics(userId)} />
    </div>
  );
}
