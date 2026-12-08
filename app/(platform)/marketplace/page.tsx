import type { Metadata } from "next";
import { RoleRedirect } from "@/components/role-redirect";

export const metadata: Metadata = {
  title: "Marketplace",
  description: "Buy original African art with escrow-protected payments and insured shipping.",
};

export default function MarketplacePage() {
  return <RoleRedirect artist="/dashboard/marketplace" collector="/collector/marketplace" label="the marketplace" />;
}
