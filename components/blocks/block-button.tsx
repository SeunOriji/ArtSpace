"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban } from "lucide-react";
import { blockUser, unblockUser } from "@/app/actions/blocks";

/** Block or unblock someone, with a confirmation. The other person isn't told. */
export function BlockButton({ username, blocked, className }: { username: string; blocked: boolean; className?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    if (
      !blocked &&
      !window.confirm(
        `Block @${username}? They won't be able to see your work, follow, message or comment on you. They aren't told, and you can unblock them in Settings.`
      )
    )
      return;
    setError(null);
    start(async () => {
      const result = blocked ? await unblockUser(username) : await blockUser(username);
      if (!result.ok) return setError(result.error);
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" onClick={toggle} disabled={pending} className={className}>
        <Ban size={14} aria-hidden />
        {blocked ? "Unblock" : "Block"}
      </button>
      {error && <span role="alert" className="text-sm text-red-400">{error}</span>}
    </>
  );
}
