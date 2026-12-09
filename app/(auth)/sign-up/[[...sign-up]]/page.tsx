"use client";

import { useState } from "react";
import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { useQueryParamOnMount } from "@/hooks/use-query-param";
import { isSelfServeRole, type SelfServeRole } from "@/lib/roles";

export default function SignUpPage() {
  // ?role=artist from "Apply to join" links carries through to the onboarding step.
  const [role, setRole] = useState<SelfServeRole | null>(null);
  useQueryParamOnMount("role", (value) => {
    if (isSelfServeRole(value)) setRole(value);
  });
  const next = role ? `/onboarding?role=${role}` : "/onboarding";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-4 py-12">
      <Link href="/" aria-label="ArtSpace home">
        <span className="font-heading text-2xl font-extrabold text-foreground">
          Art<span className="text-accent">Space</span>
        </span>
      </Link>
      <SignUp forceRedirectUrl={next} signInUrl="/sign-in" />
    </main>
  );
}
