"use client";

import { useEffect, useState } from "react";

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

/**
 * Counts down to a target `offsetMs` after mount, ticking every 30 seconds.
 * Renders placeholders until mounted so server and client markup match.
 */
export function useCountdown(offsetMs: number) {
  const [target, setTarget] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const start = Date.now();
    setTarget(start + offsetMs);
    setNow(start);
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [offsetMs]);

  if (target === null) return { days: "--", hours: "--", mins: "--" };
  const remaining = Math.max(0, target - now);
  return {
    days: pad(Math.floor(remaining / 86_400_000)),
    hours: pad(Math.floor((remaining % 86_400_000) / 3_600_000)),
    mins: pad(Math.floor((remaining % 3_600_000) / 60_000)),
  };
}
