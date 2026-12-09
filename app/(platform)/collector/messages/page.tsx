import type { Metadata } from "next";
import { requireSignIn } from "@/lib/auth";
import { CollectorMessagesView } from "@/components/collector/messages/collector-messages-view";

export const metadata: Metadata = {
  title: "Messages",
  description: "Talk to artists about works, editions and commissions.",
};

export default async function CollectorMessagesPage() {
  await requireSignIn("/collector/messages");

  return (
    <div className="h-full">
      <CollectorMessagesView />
    </div>
  );
}
