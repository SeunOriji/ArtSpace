import type { Metadata } from "next";
import { RoleRedirect } from "@/components/role-redirect";

export const metadata: Metadata = {
  title: "Discover",
  description: "Explore African art across every medium, from verified artists.",
};

export default function DiscoverPage() {
  return <RoleRedirect artist="/dashboard/feed" collector="/collector" label="Discover" />;
}
