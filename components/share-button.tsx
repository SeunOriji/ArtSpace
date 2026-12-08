"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Share2 } from "lucide-react";
import { shareOrCopy } from "@/lib/share";

/** "Share" action for feed posts: share sheet on phones, copies the link elsewhere. */
export function ShareButton({ title, path, className }: { title: string; path: string; className?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function handleClick() {
    const result = await shareOrCopy({ title, path });
    if (result === "shared") return;
    setStatus(result);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2000);
  }

  return (
    <button type="button" onClick={handleClick} className={className} aria-live="polite">
      {status === "copied" ? <Check size={17} className="text-emerald-400" /> : <Share2 size={17} />}
      {status === "copied" ? "Link copied" : status === "failed" ? "Couldn't copy link" : "Share"}
    </button>
  );
}
