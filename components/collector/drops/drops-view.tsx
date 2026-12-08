"use client";

import Image from "next/image";
import { Bell, BellRing, Check } from "lucide-react";
import { CollectorPageHeader } from "@/components/collector/collector-page-header";
import { useIsInCart } from "@/components/collector/marketplace/cart-panel";
import { collectorWorkToCartItem } from "@/lib/collector-works";
import { drops, type Drop } from "@/lib/drops";
import { cn, formatNaira, formatNairaShort } from "@/lib/utils";
import { useCountdown } from "@/hooks/use-countdown";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { useCartStore } from "@/store/cart.store";
import { useInteractionsStore } from "@/store/interactions.store";

const upcoming = drops
  .filter((d) => d.opensInMs !== undefined)
  .sort((a, b) => (a.opensInMs ?? 0) - (b.opensInMs ?? 0));
const live = drops.filter((d) => d.opensInMs === undefined);
const [next, ...later] = upcoming;

export function DropsView() {
  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
      <CollectorPageHeader
        title="Drops"
        description="Limited editions released at a set time. Turn on a reminder and we'll tell you the moment one opens."
      />

      {next && <NextDrop drop={next} />}

      <section aria-labelledby="live-drops" className="mt-10">
        <h2 id="live-drops" className="mb-4 flex items-center gap-2 font-heading text-lg font-extrabold text-foreground">
          <span className="relative flex h-2 w-2" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
          </span>
          Open now
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {live.map((d) => (
            <LiveDrop key={d.id} drop={d} />
          ))}
        </div>
      </section>

      {later.length > 0 && (
        <section aria-labelledby="later-drops" className="mt-10">
          <h2 id="later-drops" className="mb-4 font-heading text-lg font-extrabold text-foreground">
            Coming later
          </h2>
          <ul className="divide-y divide-border-subtle rounded-2xl border border-border bg-surface">
            {later.map((d) => (
              <LaterDrop key={d.id} drop={d} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function useReminder(dropId: string) {
  const hasMounted = useHasMounted();
  const on = useInteractionsStore((s) => s.remindedDropIds[dropId] ?? false) && hasMounted;
  const toggle = useInteractionsStore((s) => s.toggleDropReminder);
  return { on, toggle: () => toggle(dropId) };
}

function ReminderButton({ drop, compact }: { drop: Drop; compact?: boolean }) {
  const { on, toggle } = useReminder(drop.id);
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      className={cn(
        "flex flex-shrink-0 items-center justify-center gap-2 rounded-lg font-bold transition-colors",
        compact ? "px-3 py-2 text-xs" : "px-5 py-3 text-sm",
        on ? "border border-gold/40 bg-gold/10 text-gold" : "bg-accent text-white hover:bg-accent-hover"
      )}
    >
      {on ? <BellRing size={compact ? 13 : 15} /> : <Bell size={compact ? 13 : 15} />}
      {on ? "Reminder on" : "Remind me"}
    </button>
  );
}

/** The next drop to open, given the room: big image, a live countdown and the reminder. */
function NextDrop({ drop }: { drop: Drop }) {
  const { days, hours, mins } = useCountdown(drop.opensInMs ?? 0);
  const { on } = useReminder(drop.id);

  return (
    <article className="grid overflow-hidden rounded-2xl border border-border bg-surface lg:grid-cols-[1.15fr_1fr]">
      <div className="relative aspect-[16/11] bg-surface-overlay lg:aspect-auto lg:min-h-[380px]">
        {drop.work.image && (
          <Image
            src={drop.work.imageLarge ?? drop.work.image}
            alt={`${drop.name} preview`}
            fill
            priority
            sizes="(min-width: 1024px) 560px, 100vw"
            className="object-cover"
          />
        )}
      </div>
      <div className="flex flex-col p-6 sm:p-8">
        <p className="text-sm font-semibold text-gold">Next drop, by {drop.work.artist}</p>
        <h2 className="mt-2 font-heading text-display-md text-foreground">{drop.name}</h2>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-foreground-muted">{drop.note}</p>

        <div className="mt-6 flex gap-2" role="timer" aria-label={`Opens in ${days} days ${hours} hours ${mins} minutes`}>
          {[
            [days, "days"],
            [hours, "hours"],
            [mins, "minutes"],
          ].map(([value, label]) => (
            <div key={label} className="min-w-[72px] rounded-xl border border-border bg-background px-3 py-3 text-center">
              <p className="font-heading text-3xl font-extrabold tabular-nums leading-none text-foreground">{value}</p>
              <p className="mt-1.5 text-[11px] font-semibold text-foreground-subtle">{label}</p>
            </div>
          ))}
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs text-foreground-subtle">Edition</dt>
            <dd className="mt-0.5 font-semibold text-foreground">{drop.editionSize} pieces</dd>
          </div>
          <div>
            <dt className="text-xs text-foreground-subtle">Price</dt>
            <dd className="mt-0.5 font-semibold text-foreground">From {formatNaira(drop.work.price)}</dd>
          </div>
        </dl>

        <div className="mt-auto flex flex-wrap items-center gap-4 pt-7">
          <ReminderButton drop={drop} />
          <p className="text-xs text-foreground-subtle">{drop.waiting + (on ? 1 : 0)} collectors waiting</p>
        </div>
      </div>
    </article>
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
            <h3 className="line-clamp-2 font-heading text-base font-bold leading-snug text-foreground">{drop.name}</h3>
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

function LaterDrop({ drop }: { drop: Drop }) {
  const { days, hours } = useCountdown(drop.opensInMs ?? 0);

  return (
    <li className="flex items-center gap-4 p-4">
      <div className="relative h-14 w-12 flex-shrink-0 overflow-hidden rounded-md border border-border bg-surface-overlay">
        {drop.work.image && <Image src={drop.work.image} alt="" fill sizes="48px" className="object-cover" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-heading text-[15px] font-bold text-foreground">{drop.name}</p>
        <p className="truncate text-xs text-foreground-subtle">
          {drop.work.artist}, {drop.editionSize} pieces from {formatNairaShort(drop.work.price)}
        </p>
      </div>
      <p className="hidden flex-shrink-0 text-right sm:block">
        <span className="block font-heading text-sm font-extrabold tabular-nums text-foreground">
          {days}d {hours}h
        </span>
        <span className="text-[11px] text-foreground-subtle">until it opens</span>
      </p>
      <ReminderButton drop={drop} compact />
    </li>
  );
}
