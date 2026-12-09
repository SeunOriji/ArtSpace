import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { EventsView } from "@/components/dashboard/events/events-view";
import { getEvents } from "@/lib/events-db";

export const metadata: Metadata = {
  title: "Events",
  description: "Fairs, exhibitions, workshops and talks hosted by artists on ArtSpace.",
};

export default async function CollectorEventsPage() {
  const { userId } = await auth();
  const { upcoming, mine } = await getEvents(userId);
  return (
    <div className="px-5 py-7 lg:px-8 lg:py-8">
      <EventsView events={upcoming} mine={mine} />
    </div>
  );
}
