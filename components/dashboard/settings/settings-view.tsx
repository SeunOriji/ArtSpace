"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { Check, ChevronLeft } from "lucide-react";
import { BlockedPeople } from "@/components/blocks/blocked-people";
import { SecureAccount } from "@/components/security/secure-account";
import { MatureChoice } from "@/components/security/mature-choice";
import { cn } from "@/lib/utils";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { useClerk } from "@clerk/nextjs";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useCommissionsStore } from "@/store/commissions.store";
import {
  useSettingsStore,
  type NotificationKey,
  type PayoutProvider,
} from "@/store/settings.store";

const providers: { key: PayoutProvider; label: string; detail: string }[] = [
  { key: "paystack", label: "Paystack", detail: "Naira payouts to Nigerian and Ghanaian bank accounts." },
  { key: "stripe", label: "Stripe", detail: "Payouts in US dollars or pounds to accounts abroad." },
];

const currencies = ["NGN", "USD", "GBP"] as const;

const notificationOptions: { key: NotificationKey; label: string }[] = [
  { key: "sales", label: "Someone orders your work, or confirms it arrived" },
  { key: "commissions", label: "A commission request or reply comes in" },
  { key: "comments", label: "Someone comments on your work" },
  { key: "messages", label: "Someone messages you (at most once an hour per conversation)" },
  { key: "events", label: "Someone books one of your events" },
  { key: "follows", label: "Someone follows you, or an artist you follow publishes a new work" },
];

const planLabels = { free: "Free", studio: "Studio", gallery: "Gallery" } as const;

export function SettingsView() {
  const user = useCurrentUser();

  return (
    <div className="mx-auto max-w-[760px] px-5 py-7 lg:px-8 lg:py-8">
      <div className="mb-7 flex items-center gap-3">
        <Link
          href="/dashboard"
          aria-label="Back to home"
          className="flex h-[34px] w-[34px] flex-shrink-0 items-center justify-center rounded-lg border border-border bg-surface-raised text-foreground-muted transition-colors hover:text-foreground"
        >
          <ChevronLeft size={16} />
        </Link>
        <h1 className="font-heading text-2xl font-extrabold text-foreground">Settings</h1>
      </div>

      <div className="flex flex-col gap-5">
        <AccountSection />
        <PayoutSection />
        <AvailabilitySection />
        <NotificationsSection />
        <MatureChoice />
        <BlockedPeople />
        <SecureAccount />
        <Panel title="Plan" description="What you pay and the commission ArtSpace takes on each sale.">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-foreground">
              You&apos;re on the <span className="font-bold">{planLabels[user?.plan ?? "free"]}</span> plan.
            </p>
            <Link href="/pricing" className="text-sm font-bold text-accent hover:text-accent-hover">
              Compare plans
            </Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Panel({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="font-heading text-base font-bold text-foreground">{title}</h2>
      <p className="mt-1 text-sm text-foreground-muted">{description}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function useSavedFlash() {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(t);
  }, [saved]);
  return [saved, () => setSaved(true)] as const;
}

function SaveButton({ saved, disabled }: { saved: boolean; disabled?: boolean }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
    >
      {saved && <Check size={15} />}
      {saved ? "Saved" : "Save changes"}
    </button>
  );
}

const inputClass =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus:border-accent";

function AccountSection() {
  const user = useCurrentUser();
  const { openUserProfile } = useClerk();

  return (
    <Panel
      title="Account"
      description="Your name, email, password, two-step sign-in and the devices you're signed in on."
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-foreground">{user?.name || "—"}</p>
          <p className="truncate text-sm text-foreground-muted">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => openUserProfile()}
          className="rounded-xl border border-border px-4 py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-surface-raised"
        >
          Manage account
        </button>
      </div>
    </Panel>
  );
}

function PayoutSection() {
  const hasMounted = useHasMounted();
  const storedProvider = useSettingsStore((s) => s.payoutProvider);
  const storedCurrency = useSettingsStore((s) => s.payoutCurrency);
  const setPayout = useSettingsStore((s) => s.setPayout);
  // Unsaved choices; until the user picks, show what's saved.
  const [draftProvider, setProvider] = useState<PayoutProvider | null>(null);
  const [draftCurrency, setCurrency] = useState<(typeof currencies)[number] | null>(null);
  const provider = draftProvider ?? (hasMounted ? storedProvider : null);
  const currency = draftCurrency ?? (hasMounted ? storedCurrency : "NGN");
  const [saved, flashSaved] = useSavedFlash();

  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!provider) return;
    setError(null);
    const problem = await setPayout(provider, currency);
    if (problem) return setError(problem);
    flashSaved();
  }

  return (
    <Panel
      title="Payouts"
      description="Where money from sales goes once a buyer confirms delivery. You'll connect the account when payouts open."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="sr-only">Payout provider</legend>
          {providers.map((p) => (
            <label
              key={p.key}
              className="flex cursor-pointer gap-3 rounded-xl border border-border bg-background p-4 transition hover:border-accent/60 has-[:checked]:border-accent has-[:checked]:bg-accent/5"
            >
              <input
                type="radio"
                name="provider"
                value={p.key}
                checked={provider === p.key}
                onChange={() => setProvider(p.key)}
                className="mt-1 accent-accent"
              />
              <span>
                <span className="block text-sm font-bold text-foreground">{p.label}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-foreground-muted">{p.detail}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <label className="block max-w-[200px] text-sm font-medium text-foreground-muted">
          Payout currency
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as (typeof currencies)[number])}
            className={cn(inputClass, "mt-1.5")}
          >
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <SaveButton saved={saved} disabled={!provider} />
          {error && (
            <p role="alert" className="text-xs text-red-400">
              {error}
            </p>
          )}
        </div>
      </form>
    </Panel>
  );
}

function AvailabilitySection() {
  const hasMounted = useHasMounted();
  const settings = useCommissionsStore((s) => s.settings);
  const updateSettings = useCommissionsStore((s) => s.updateSettings);
  const loaded = useCommissionsStore((s) => s.loaded);
  const isOpen = hasMounted && settings.isOpen;

  return (
    <Panel title="Commissions" description="Whether collectors can send you new commission requests.">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <label className="flex cursor-pointer items-center gap-3 text-sm text-foreground">
          <button
            type="button"
            role="switch"
            aria-checked={isOpen}
            disabled={!loaded}
            onClick={() => void updateSettings({ ...settings, isOpen: !settings.isOpen })}
            className={cn(
              "relative h-[26px] w-[46px] flex-shrink-0 rounded-full transition-colors",
              isOpen ? "bg-accent" : "bg-surface-overlay"
            )}
          >
            <span
              className={cn(
                "absolute top-[3px] h-5 w-5 rounded-full bg-foreground transition-all",
                isOpen ? "left-[23px]" : "left-[3px]"
              )}
            />
          </button>
          {isOpen ? "Open to new commissions" : "Closed to new commissions"}
        </label>
        <Link href="/dashboard/commissions/settings" className="text-sm font-bold text-accent hover:text-accent-hover">
          Prices, deposit and slots
        </Link>
      </div>
    </Panel>
  );
}

export function NotificationsSection({
  options = notificationOptions,
}: {
  options?: { key: NotificationKey; label: string }[];
}) {
  const hasMounted = useHasMounted();
  const notifications = useSettingsStore((s) => s.notifications);
  const toggle = useSettingsStore((s) => s.toggleNotification);

  return (
    <Panel
      title="Email notifications"
      description="Saved as you tick or untick. Emails about your own orders, bookings and verification always come."
    >
      <ul className="flex flex-col gap-3">
        {options.map((o) => (
          <li key={o.key}>
            <label className="flex cursor-pointer items-center gap-3 text-sm text-foreground">
              <input
                type="checkbox"
                checked={hasMounted && notifications[o.key]}
                onChange={() => toggle(o.key)}
                className="h-4 w-4 accent-accent"
              />
              {o.label}
            </label>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
