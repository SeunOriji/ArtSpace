import type { Metadata } from "next";
import { SubmitEventForm } from "@/components/dashboard/events/submit-event-form";

export const metadata: Metadata = {
  title: "Submit an Event",
  description: "Submit an exhibition, fair, workshop or talk for review.",
};

export default function NewEventPage() {
  return (
    <div className="px-5 pt-7 sm:px-8 sm:pt-8">
      <SubmitEventForm />
    </div>
  );
}
