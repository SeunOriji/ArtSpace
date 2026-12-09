import type { Metadata } from "next";
import { requireSignIn } from "@/lib/auth";
import { SubmitEventForm } from "@/components/dashboard/events/submit-event-form";

export const metadata: Metadata = {
  title: "Host an Event",
  description: "List an exhibition, fair, workshop or talk.",
};

export default async function NewEventPage() {
  const userId = await requireSignIn("/dashboard/events/new");
  return (
    <div className="px-5 pt-7 sm:px-8 sm:pt-8">
      <SubmitEventForm userId={userId} />
    </div>
  );
}
