"use client";

import { useEffect, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { Bell, BellRing, Check } from "lucide-react";
import { setDropReminder } from "@/app/actions/drops";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { CollectorPageHeader } from "@/components/collector/collector-page-header";
import { useIsInCart } from "@/components/collector/marketplace/cart-panel";
import { collectorWorkToCartItem } from "@/lib/collector-works";
import type { Drop, UpcomingDrop } from "@/lib/drops";
import { cn, formatNairaShort } from "@/lib/utils";
import { useCartStore } from "@/store/cart.store";

export function DropsView({ drops, upcoming, signedIn }: { drops: Drop[]; upcoming: UpcomingDrop[]; signedIn: boolean }) {
  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
      <CollectorPageHeader
        title="Drops"
        description="Limited editions on sale now, and timed drops you can be reminded about."
      />

      {upcoming.length > 0 && (
        <section aria-labelledby="upcoming-drops" className="mt-8">
          <h2 id="upcoming-drops" className="mb-4 font-heading text-lg font-extrabold text-foreground">
            Coming soon
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {upcoming.map((d) => (
              <Upcoming key={d.id} drop={d} signedIn={signedIn} />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="live-drops" className="mt-8">
        <h2 id="live-drops" className="mb-4 flex items-center gap-2 font-heading text-lg font-extrabold text-foreground">
          <span className="relative flex h-2 w-2" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
          </span>
          Open now
        </h2>
        {drops.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
            <p className="font-heading text-lg font-bold text-foreground">No limited editions on sale</p>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-foreground-muted">
              When an artist lists a work as an edition, it shows up here.{" "}
              <Link href="/collector/marketplace" className="font-semibold text-accent hover:underline">
                Browse the marketplace
              </Link>
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {drops.map((d) => (
              <LiveDrop key={d.id} drop={d} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function LiveDrop({ drop }: { drop: Drop }) {
  const inCart = useIsInCart(drop.work.id);
  const toggleItem = useCartStore((s) => s.toggleItem);
  const left = drop.editionSize - drop.claimed;
  const claimedPct = Math.round((drop.claimed / drop.editionSize) * 100);

  return (
    <article className="flex gap-4 rounded-2xl border border-border bg-surface p-4">
      <div className="relative aspect-[4/5] w-28 flex-shrink-0 overflow-hidden rounded-lg border border-border bg-surface-overlay sm:w-32">
        {drop.work.image && (
          <Image src={drop.work.image} alt={drop.name} fill sizes="128px" className="object-cover" />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="line-clamp-2 font-heading text-base font-bold leading-snug text-foreground">
              <Link href={drop.work.href ?? `/works/${drop.id}`} className="hover:text-accent">
                {drop.name}
              </Link>
            </h3>
            <p className="truncate text-xs text-foreground-subtle">{drop.work.artist}</p>
          </div>
          <p className="flex-shrink-0 font-heading text-sm font-extrabold text-accent">{formatNairaShort(drop.work.price)}</p>
        </div>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-foreground-muted">{drop.note}</p>

        <div className="mt-auto pt-3">
          <div className="mb-1.5 flex justify-between text-[11px] font-semibold">
            <span className="text-foreground">
              {left} of {drop.editionSize} left
            </span>
            <span className="text-foreground-subtle">{claimedPct}% claimed</span>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-surface-overlay"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={drop.editionSize}
            aria-valuenow={drop.claimed}
            aria-label={`${drop.claimed} of ${drop.editionSize} editions claimed`}
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${claimedPct}%` }} />
          </div>
          <button
            type="button"
            onClick={() => toggleItem(collectorWorkToCartItem(drop.work))}
            aria-pressed={inCart}
            className={cn(
              "mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-bold transition-colors",
              inCart
                ? "border-accent bg-surface-raised text-foreground hover:bg-surface-overlay"
                : "border-accent bg-accent text-white hover:bg-accent-hover"
            )}
          >
            {inCart ? (
              <>
                <Check size={14} />
                In cart
              </>
            ) : (
              "Add to cart"
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

const releaseFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** "2d 4h", "3h 20m" or "12m" until `iso`, updated every 30 seconds. Empty until mounted. */
function useTimeUntil(iso: string) {
  const hasMounted = useHasMounted();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  if (!hasMounted) return "";
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "now";
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.max(1, Math.floor((ms % 3_600_000) / 60_000));
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function Upcoming({ drop, signedIn }: { drop: UpcomingDrop; signedIn: boolean }) {
  const hasMounted = useHasMounted();
  const until = useTimeUntil(drop.releaseAt);
  const [reminding, setReminding] = useState(drop.reminding);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function toggle() {
    const next = !reminding;
    setReminding(next);
    setError(null);
    start(async () => {
      const result = await setDropReminder(drop.id, next).catch(() => ({ ok: false as const, error: "Check your connection." }));
      if (!result.ok) {
        setReminding(!next);
        setError(result.error);
      }
    });
  }

  const button =
    "mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-bold transition-colors";

  return (
    <article className="flex gap-4 rounded-2xl border border-border bg-surface p-4">
      <div className="relative aspect-[4/5] w-28 flex-shrink-0 overflow-hidden rounded-lg border border-border bg-surface-overlay sm:w-32">
        <Image src={drop.imageUrl} alt={drop.name} fill sizes="128px" className="object-cover" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="line-clamp-2 font-heading text-base font-bold leading-snug text-foreground">
              <Link href={`/works/${drop.id}`} className="hover:text-accent">
                {drop.name}
              </Link>
            </h3>
            <p className="truncate text-xs text-foreground-subtle">{drop.artist}</p>
          </div>
          <p className="flex-shrink-0 font-heading text-sm font-extrabold text-accent">{formatNairaShort(drop.price)}</p>
        </div>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-foreground-muted">{drop.note}</p>

        <div className="mt-auto pt-3">
          <p className="text-[11px] font-semibold text-foreground">
            Edition of {drop.editionSize}. Drops{" "}
            <time dateTime={drop.releaseAt}>{hasMounted ? releaseFormat.format(new Date(drop.releaseAt)) : ""}</time>
          </p>
          {until && <p className="mt-0.5 font-heading text-lg font-extrabold text-gold">in {until}</p>}
          {signedIn ? (
            <button
              type="button"
              onClick={toggle}
              disabled={pending}
              aria-pressed={reminding}
              className={cn(
                button,
                reminding
                  ? "border-gold bg-surface-raised text-gold hover:bg-surface-overlay"
                  : "border-border text-foreground hover:bg-surface-raised"
              )}
            >
              {reminding ? <BellRing size={14} /> : <Bell size={14} />}
              {reminding ? "We'll email you when it drops" : "Remind me"}
            </button>
          ) : (
            <Link
              href={`/sign-in?redirect_url=${encodeURIComponent("/collector/drops")}`}
              className={cn(button, "border-border text-foreground hover:bg-surface-raised")}
            >
              <Bell size={14} />
              Sign in to get a reminder
            </Link>
          )}
          {error && (
            <p role="alert" className="mt-1.5 text-xs text-red-400">
              {error}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
