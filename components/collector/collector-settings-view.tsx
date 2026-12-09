"use client";

import { NotificationsSection } from "@/components/dashboard/settings/settings-view";

const options = [
  { key: "commissions" as const, label: "An artist sends a quote or moves your commission on" },
  { key: "messages" as const, label: "Someone messages you (at most once an hour per conversation)" },
  { key: "follows" as const, label: "An artist you follow publishes a new work" },
];

export function CollectorSettingsView() {
  return (
    <div className="mx-auto max-w-[760px] px-5 py-7 pb-28 lg:px-8 lg:py-8">
      <h1 className="mb-7 font-heading text-2xl font-extrabold text-foreground">Settings</h1>
      <NotificationsSection options={options} />
    </div>
  );
}
