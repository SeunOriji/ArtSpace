import type { Metadata } from "next";
import { SalesView } from "@/components/dashboard/sales/sales-view";

export const metadata: Metadata = {
  title: "Sales",
  description: "Orders for your works: confirm payment, ship, and see what's been delivered.",
};

export default function SalesPage() {
  return (
    <div className="px-5 py-7 lg:px-8 lg:py-8">
      <SalesView />
    </div>
  );
}
