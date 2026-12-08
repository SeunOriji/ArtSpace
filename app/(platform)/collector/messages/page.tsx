import type { Metadata } from "next";
import { CollectorMessagesView } from "@/components/collector/messages/collector-messages-view";

export const metadata: Metadata = {
  title: "Messages",
  description: "Talk to artists about works, editions and commissions.",
};

export default function CollectorMessagesPage() {
  return (
    <div className="h-full">
      <CollectorMessagesView />
    </div>
  );
}
