"use client";

import { LogOut } from "lucide-react";
import { NotificationsSection } from "@/components/dashboard/settings/settings-view";
import { useSignOut } from "@/hooks/use-sign-out";
import { BlockedPeople } from "@/components/blocks/blocked-people";
import { SecureAccount } from "@/components/security/secure-account";
import { MatureChoice } from "@/components/security/mature-choice";

const options = [
  { key: "commissions" as const, label: "An artist sends a quote or moves your commission on" },
  { key: "messages" as const, label: "Someone messages you (at most once an hour per conversation)" },
  { key: "follows" as const, label: "An artist you follow publishes a new work" },
];

export function CollectorSettingsView() {
  const handleLogout = useSignOut();
  return (
    <div className="mx-auto max-w-[760px] px-5 py-7 pb-28 lg:px-8 lg:py-8">
      <h1 className="mb-7 font-heading text-2xl font-extrabold text-foreground">Settings</h1>
      <NotificationsSection options={options} />
      <MatureChoice />
      <BlockedPeople />
      <SecureAccount />
      {/* On a phone or tablet the sidebar (with its Log out button) is hidden, so it's here too. */}
      <div className="mt-8 border-t border-border pt-6 lg:hidden">
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised hover:text-red-400"
        >
          <LogOut size={16} />
          Log out
        </button>
      </div>
    </div>
  );
}
