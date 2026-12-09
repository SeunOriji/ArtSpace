"use client";

import { MessagesView } from "@/components/dashboard/messages/messages-view";

/** Collectors and artists share one inbox; this keeps the collector page's import stable. */
export function CollectorMessagesView() {
  return <MessagesView />;
}
