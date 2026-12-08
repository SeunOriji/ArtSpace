import type { Metadata } from "next";
import { CollectorCommissionsView } from "@/components/collector/commissions/collector-commissions-view";

export const metadata: Metadata = {
  title: "My Commissions",
  description: "Quotes, progress and payments for work made just for you.",
};

export default function CollectorCommissionsPage() {
  return <CollectorCommissionsView />;
}
