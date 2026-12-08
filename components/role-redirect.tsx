"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth.store";

/**
 * Public section links (/marketplace, /events…) land on the matching page of the
 * visitor's own area. Visitors who aren't signed in see the collector version,
 * which doesn't require an account.
 */
export function RoleRedirect({ artist, collector, label }: { artist: string; collector: string; label: string }) {
  const router = useRouter();

  useEffect(() => {
    // Read the persisted session directly: this runs before the app-wide rehydrate settles.
    useAuthStore.persist.rehydrate();
    const role = useAuthStore.getState().user?.role;
    router.replace(role === "artist" ? artist : collector);
  }, [artist, collector, router]);

  return (
    <main className="flex min-h-screen items-center justify-center px-4" aria-live="polite">
      <p className="text-sm text-foreground-muted">Opening {label}…</p>
    </main>
  );
}
