import type { Metadata } from "next";
import { RoleRedirect } from "@/components/role-redirect";

export const metadata: Metadata = {
  title: "Events",
  description: "African art fairs, exhibitions, workshops and talks near you and online.",
};

export default function EventsPage() {
  return <RoleRedirect artist="/dashboard/events" collector="/collector/events" label="events" />;
}
