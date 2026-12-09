import type { Metadata } from "next";
import { requireSignIn } from "@/lib/auth";
import { CollectorCommissionsView } from "@/components/collector/commissions/collector-commissions-view";

export const metadata: Metadata = {
  title: "My Commissions",
  description: "Quotes, progress and payments for work made just for you.",
};

export default async function CollectorCommissionsPage() {
  await requireSignIn("/collector/commissions");

  return <CollectorCommissionsView />;
}
