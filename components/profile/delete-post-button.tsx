"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deletePost } from "@/app/actions/profile";

export function DeletePostButton({ postId }: { postId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button
        type="button"
        aria-label="Delete post"
        onClick={() => setConfirming(true)}
        className="rounded-lg p-2 text-foreground-subtle transition-colors hover:bg-surface-raised hover:text-red-400"
      >
        <Trash2 size={16} />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1.5 text-xs font-semibold">
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => void (await deletePost(postId)))}
        className="rounded-lg bg-red-500/15 px-2.5 py-1.5 text-red-300 transition-colors hover:bg-red-500/25 disabled:opacity-60"
      >
        {pending ? "Deleting…" : "Delete"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => setConfirming(false)}
        className="rounded-lg px-2.5 py-1.5 text-foreground-muted transition-colors hover:bg-surface-raised"
      >
        Keep
      </button>
    </div>
  );
}
