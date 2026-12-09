"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { isRole, type PublicUserMetadata } from "@/lib/roles";

/**
 * Public section links (/marketplace, /events…) land on the matching page of the
 * visitor's own area. Visitors who aren't signed in see the collector version,
 * which doesn't require an account.
 */
export function RoleRedirect({ artist, collector, label }: { artist: string; collector: string; label: string }) {
  const router = useRouter();
  const { isLoaded, user } = useUser();

  useEffect(() => {
    if (!isLoaded) return;
    const role = (user?.publicMetadata as PublicUserMetadata | undefined)?.role;
    router.replace(isRole(role) && role === "artist" ? artist : collector);
  }, [isLoaded, user, artist, collector, router]);

  return (
    <main className="flex min-h-screen items-center justify-center px-4" aria-live="polite">
      <p className="text-sm text-foreground-muted">Opening {label}…</p>
    </main>
  );
}
