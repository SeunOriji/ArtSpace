"use client";

import { useEffect, useState } from "react";
import { useHasMounted } from "./use-has-mounted";

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

/**
 * Counts down to a target `offsetMs` after mount, ticking every 30 seconds.
 * Renders placeholders until mounted so server and client markup match.
 */
export function useCountdown(offsetMs: number) {
  const hasMounted = useHasMounted();
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(start);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  if (!hasMounted) return { days: "--", hours: "--", mins: "--" };
  const remaining = Math.max(0, start + offsetMs - now);
  return {
    days: pad(Math.floor(remaining / 86_400_000)),
    hours: pad(Math.floor((remaining % 86_400_000) / 3_600_000)),
    mins: pad(Math.floor((remaining % 3_600_000) / 60_000)),
  };
}
