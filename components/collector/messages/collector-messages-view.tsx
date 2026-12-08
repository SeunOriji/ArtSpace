"use client";

import { MessagesView } from "@/components/dashboard/messages/messages-view";
import { useCollectorMessagesStore } from "@/store/collector-messages.store";

/** Client wrapper so the server page doesn't have to pass a store hook across the boundary. */
export function CollectorMessagesView() {
  return <MessagesView useStore={useCollectorMessagesStore} />;
}
