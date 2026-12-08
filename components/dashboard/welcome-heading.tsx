"use client";

import { useHasMounted } from "@/hooks/use-has-mounted";
import { useAuthStore } from "@/store/auth.store";

export function WelcomeHeading() {
  const hasMounted = useHasMounted();
  const userName = useAuthStore((s) => s.user?.name);
  const firstName = (hasMounted && userName?.trim().split(/\s+/)[0]) || "Amara";

  return (
    <h1 className="font-heading text-2xl font-bold text-foreground lg:text-3xl">
      Let&apos;s set up your studio, {firstName}.
    </h1>
  );
}
