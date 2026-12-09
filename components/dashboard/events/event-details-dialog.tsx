"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, Clock, MapPin, Minus, Plus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { badgeText, badgeTone, formatEventPrice, placesLeft, type EventItem } from "@/lib/events";
import { getStreamLink } from "@/app/actions/events";
import { useEventBookingsStore } from "@/store/event-bookings.store";

const MAX_TICKETS = 4;

/** The booking for an event, or undefined; always undefined until mounted so markup matches the server. */
export function useEventBooking(eventId: string) {
  const hasMounted = useHasMounted();
  const booking = useEventBookingsStore((s) => s.bookings[eventId]);
  return hasMounted ? booking : undefined;
}

function bookingNoun(event: EventItem, quantity: number) {
  if (event.price === null) return quantity === 1 ? "place" : "places";
  if (event.cta === "Book") return quantity === 1 ? "place" : "places";
  return quantity === 1 ? "ticket" : "tickets";
}

export function EventDetailsDialog({ event, onClose }: { event: EventItem | null; onClose: () => void }) {
  return (
    <Dialog open={event !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[560px]">
        {event && <EventDetails key={event.id} event={event} />}
      </DialogContent>
    </Dialog>
  );
}

function EventDetails({ event }: { event: EventItem }) {
  const router = useRouter();
  const pathname = usePathname();
  const booking = useEventBooking(event.id);
  const book = useEventBookingsStore((s) => s.book);
  const cancel = useEventBookingsStore((s) => s.cancel);
  const [quantity, setQuantity] = useState(1);
  const [tierName, setTierName] = useState(() => [...event.tiers].sort((a, b) => a.price - b.price)[0]?.name ?? "");
  const tier = event.tiers.find((t) => t.name === tierName) ?? null;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [streamLink, setStreamLink] = useState<string | null>(null);
  const isFree = event.price === null;
  const unitPrice = tier?.price ?? event.price ?? 0;
  const total = unitPrice * quantity;
  const dateLabel = event.dateLabel ?? `${event.month} ${Number(event.day)}`;
  const left = placesLeft(event);
  const maxTickets = Math.max(1, Math.min(MAX_TICKETS, left ?? MAX_TICKETS));
  const full = left === 0 && !booking;
  const messagesHref = `${pathname.startsWith("/dashboard") ? "/dashboard" : "/collector"}/messages?with=${event.hostUsername}`;
  const canSeeLink = event.type === "virtual" && (event.own || Boolean(booking));

  useEffect(() => {
    if (!canSeeLink) return;
    let live = true;
    getStreamLink(event.id).then((l) => live && setStreamLink(l));
    return () => {
      live = false;
    };
  }, [canSeeLink, event.id]);

  async function act(run: () => Promise<string | null>) {
    setBusy(true);
    setError(null);
    const e = await run();
    setBusy(false);
    if (e) setError(e);
    else router.refresh();
  }

  return (
    <>
      <DialogHeader>
        <span
          className={cn(
            "mb-2 inline-block rounded-full border bg-background/85 px-2.5 py-1 text-[10px] font-bold",
            badgeTone[event.badge]
          )}
        >
          {badgeText[event.badge]}
        </span>
        <DialogTitle className="pr-10">{event.title}</DialogTitle>
        <DialogDescription>
          {event.venue} · Hosted by{" "}
          <Link href={`/u/${event.hostUsername}`} className="font-semibold text-foreground hover:text-accent">
            {event.own ? "you" : event.hostName}
          </Link>
        </DialogDescription>
      </DialogHeader>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-7">
        {event.bannerUrl && (
          <div className="relative mb-5 aspect-[16/6] overflow-hidden rounded-xl border border-border-subtle">
            <Image src={event.bannerUrl} alt="" fill sizes="560px" className="object-cover" />
          </div>
        )}
        <dl className="grid gap-3 sm:grid-cols-3">
          <Fact icon={<CalendarDays size={14} />} label="Date" value={dateLabel} />
          <Fact icon={<Clock size={14} />} label="Time" value={event.time || "See details"} />
          <Fact icon={<MapPin size={14} />} label="Where" value={event.city === "online" ? "Online" : event.venue.split(" · ")[0]} />
        </dl>
        {event.description && (
          <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-foreground-muted">{event.description}</p>
        )}

        {event.tiers.length > 1 && (
          <fieldset className="mt-5">
            <legend className="mb-2 text-xs font-semibold text-foreground-subtle">Tickets</legend>
            <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle text-sm">
              {event.tiers.map((t) => {
                const choosable = !event.own && !booking && !full;
                const chosen = booking ? booking.tier === t.name : tierName === t.name;
                return (
                  <label
                    key={t.name}
                    className={cn("flex items-center justify-between gap-3 px-4 py-2.5", choosable && "cursor-pointer hover:bg-surface-raised")}
                  >
                    <span className="flex items-center gap-2.5">
                      {choosable && (
                        <input
                          type="radio"
                          name="tier"
                          checked={chosen}
                          onChange={() => setTierName(t.name)}
                          className="accent-accent"
                        />
                      )}
                      <span className={cn("font-semibold", chosen ? "text-foreground" : "text-foreground-muted")}>{t.name}</span>
                    </span>
                    <span className="text-foreground-muted">{formatEventPrice(t.price)}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {streamLink && (
          <a
            href={streamLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 block truncate rounded-xl border border-blue-400/30 bg-blue-400/10 px-4 py-3 text-sm font-semibold text-blue-400 hover:underline"
          >
            Join online: {streamLink}
          </a>
        )}

        {event.own ? (
          <p className="mt-6 rounded-xl border border-border-subtle bg-background p-4 text-sm text-foreground-muted">
            You&apos;re hosting this. {event.taken} {event.taken === 1 ? "place" : "places"} reserved
            {left !== null && `, ${left} left`}.
          </p>
        ) : booking ? (
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <CheckCircle2 size={18} className="mt-0.5 flex-shrink-0 text-emerald-400" />
            <div className="text-sm">
              <p className="font-bold text-foreground">
                You&apos;re going · {booking.quantity} {booking.tier ? `${booking.tier} ` : ""}
                {bookingNoun(event, booking.quantity)}
              </p>
              <p className="mt-0.5 text-foreground-muted">
                {isFree
                  ? "The host can see you're coming."
                  : `Reserved, ${formatEventPrice((event.tiers.find((t) => t.name === booking.tier)?.price ?? event.price ?? 0) * booking.quantity)}. Online payment isn't switched on yet, so `}
                {!isFree && (
                  <Link href={messagesHref} className="font-semibold text-foreground underline-offset-2 hover:underline">
                    message the host
                  </Link>
                )}
                {!isFree && " to arrange it."}
              </p>
            </div>
          </div>
        ) : (
          !isFree &&
          !full && (
            <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-border-subtle bg-background p-4">
              <div>
                <p className="text-sm font-bold text-foreground">
                  {formatEventPrice(unitPrice)} each{tier && event.tiers.length > 1 ? ` · ${tier.name}` : ""}
                </p>
                <p className="text-xs text-foreground-subtle">
                  Up to {maxTickets} per person{left !== null && left <= 20 ? ` · ${left} left` : ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="One fewer"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => q - 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-foreground transition-colors hover:bg-surface-overlay disabled:opacity-40"
                >
                  <Minus size={14} />
                </button>
                <span className="w-4 text-center font-heading text-base font-bold text-foreground" aria-live="polite">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="One more"
                  disabled={quantity >= maxTickets}
                  onClick={() => setQuantity((q) => q + 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-foreground transition-colors hover:bg-surface-overlay disabled:opacity-40"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          )
        )}

        {error && (
          <p role="alert" className="mt-4 text-sm text-red-400">
            {error}{" "}
            {error.startsWith("Sign in") && (
              <Link href="/sign-in" className="font-semibold underline">
                Sign in
              </Link>
            )}
          </p>
        )}
      </div>

      {!event.own && (
        <DialogFooter>
          {booking ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => cancel(event.id))}
              className="text-xs font-bold text-foreground-muted transition-colors hover:text-red-400 disabled:opacity-50"
            >
              Cancel {isFree ? "RSVP" : "booking"}
            </button>
          ) : (
            <span className="text-xs text-foreground-subtle">
              {full ? "This event is full" : isFree ? "Free entry" : "Nothing is charged now"}
            </span>
          )}
          {!booking && !full && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => book(event.id, isFree ? 1 : quantity, tier?.name ?? ""))}
              className="rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
            >
              {isFree ? "RSVP" : `Reserve ${quantity} ${bookingNoun(event, quantity)} · ${formatEventPrice(total)}`}
            </button>
          )}
        </DialogFooter>
      )}
    </>
  );
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-background p-3">
      <dt className="flex items-center gap-1.5 text-[11px] text-foreground-subtle">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 text-sm font-bold text-foreground">{value}</dd>
    </div>
  );
}
