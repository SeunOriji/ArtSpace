"use client";

import { useState, useTransition } from "react";
import { useClerk } from "@clerk/nextjs";
import { ShieldCheck } from "lucide-react";
import { secureMyAccount } from "@/app/actions/security";
import { useSignOut } from "@/hooks/use-sign-out";

/** Settings panel for people who think someone else got into their account, and for setting up 2-step sign-in. */
export function SecureAccount() {
  const { openUserProfile } = useClerk();
  const signOut = useSignOut();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function secure() {
    if (!window.confirm("Sign out of every device now? You'll need to sign back in, then change your password.")) return;
    setError(null);
    start(async () => {
      const result = await secureMyAccount();
      if (!result.ok) return setError(result.error);
      await signOut();
    });
  }

  return (
    <section className="mt-8 rounded-2xl border border-border bg-surface p-5">
      <h2 className="flex items-center gap-2 font-heading text-base font-bold text-foreground">
        <ShieldCheck size={18} className="text-gold" aria-hidden />
        Account security
      </h2>
      <p className="mt-1 text-sm text-foreground-muted">
        Use 2-step sign-in, and a password you don&apos;t use anywhere else. If you think someone else got into your account, sign out of every device,
        then sign back in and change your password. Report it within 24 hours (Terms 6.6) at the security address on the Contact page.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => openUserProfile()}
          className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised"
        >
          Password and 2-step sign-in
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={secure}
          className="rounded-xl border border-red-500/40 px-4 py-2.5 text-sm font-semibold text-red-400 transition-colors hover:bg-red-500/10 disabled:opacity-60"
        >
          {pending ? "Signing you out…" : "Secure my account"}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
    </section>
  );
}
