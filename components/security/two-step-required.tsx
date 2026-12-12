"use client";

import { useClerk } from "@clerk/nextjs";
import { ShieldCheck } from "lucide-react";

/** Shown in place of the artist and staff areas until the person has turned on 2-step sign-in. */
export function TwoStepRequired() {
  const { openUserProfile, signOut } = useClerk();
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-6 text-center">
      <ShieldCheck size={36} className="mx-auto text-gold" aria-hidden />
      <h1 className="font-heading text-2xl font-extrabold text-foreground">Turn on 2-step sign-in</h1>
      <p className="text-[15px] leading-relaxed text-foreground-muted">
        Artists and staff need 2-step sign-in to protect their account, their ID documents and their money. It takes a minute with an authenticator app.
        After you set it up, refresh this page.
      </p>
      <button
        type="button"
        onClick={() => openUserProfile()}
        className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-background transition-colors hover:bg-accent-hover"
      >
        Set up 2-step sign-in
      </button>
      <button type="button" onClick={() => signOut({ redirectUrl: "/" })} className="text-sm text-foreground-subtle hover:text-foreground-muted">
        Log out
      </button>
    </main>
  );
}
