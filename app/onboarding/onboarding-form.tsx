"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Palette, ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQueryParamOnMount } from "@/hooks/use-query-param";
import { MIN_AGE } from "@/lib/legal";
import { isSelfServeRole, type SelfServeRole } from "@/lib/roles";
import { completeOnboarding, type OnboardingState } from "./actions";

const roleOptions: { key: SelfServeRole; label: string; detail: string; icon: typeof Palette }[] = [
  { key: "artist", label: "I'm an artist", detail: "Show and sell work, take commissions, run events.", icon: Palette },
  { key: "collector", label: "I'm a collector", detail: "Discover, buy and commission African art.", icon: ShoppingBag },
];

export function OnboardingForm() {
  const [state, formAction, pending] = useActionState<OnboardingState, FormData>(completeOnboarding, { error: null });
  const [role, setRole] = useState<SelfServeRole | null>(null);
  useQueryParamOnMount("role", (value) => {
    if (isSelfServeRole(value)) setRole(value);
  });

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <fieldset className="grid gap-3">
        <legend className="mb-2 text-sm font-medium text-foreground-muted">Account type</legend>
        {roleOptions.map(({ key, label, detail, icon: Icon }) => (
          <label
            key={key}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border bg-surface p-4 transition",
              role === key ? "border-accent bg-accent/5" : "border-border hover:border-accent/60"
            )}
          >
            <input
              type="radio"
              name="role"
              value={key}
              checked={role === key}
              onChange={() => setRole(key)}
              className="sr-only"
              required
            />
            <Icon size={18} className={role === key ? "mt-0.5 text-accent" : "mt-0.5 text-foreground-subtle"} />
            <span>
              <span className="block text-sm font-bold text-foreground">{label}</span>
              <span className="mt-0.5 block text-xs text-foreground-muted">{detail}</span>
            </span>
          </label>
        ))}
        <p className="text-xs text-foreground-subtle">You can&apos;t switch account type later without contacting support.</p>
      </fieldset>

      <label className="block text-sm font-medium text-foreground-muted">
        Date of birth
        <input
          type="date"
          name="dob"
          required
          className="mt-1.5 w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground outline-none transition focus:border-accent"
        />
        <span className="mt-1.5 block text-xs text-foreground-subtle">You must be {MIN_AGE} or older to join.</span>
      </label>

      <label className="flex cursor-pointer items-start gap-3 text-sm text-foreground-muted">
        <input type="checkbox" name="terms" required className="mt-0.5 h-4 w-4 accent-accent" />
        <span>
          I agree to the{" "}
          <Link href="/terms" target="_blank" className="font-semibold text-accent hover:text-accent-hover">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" target="_blank" className="font-semibold text-accent hover:text-accent-hover">
            Privacy Policy
          </Link>
          .
        </span>
      </label>

      {state.error && (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
      >
        {pending ? "Setting up…" : "Continue"}
      </button>
    </form>
  );
}
