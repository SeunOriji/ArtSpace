import type { Metadata } from "next";
import { EventsView } from "@/components/dashboard/events/events-view";

export const metadata: Metadata = {
  title: "Events",
  description: "Fairs, exhibitions, workshops and talks from the artists you collect.",
};

export default function CollectorEventsPage() {
  return (
    <div className="px-5 py-7 lg:px-8 lg:py-8">
      <EventsView />
    </div>
  );
}
