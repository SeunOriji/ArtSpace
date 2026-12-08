"use client";

import { useState } from "react";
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
import { badgeText, badgeTone, formatEventPrice, type EventItem } from "@/lib/events";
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
  const booking = useEventBooking(event.id);
  const book = useEventBookingsStore((s) => s.book);
  const cancel = useEventBookingsStore((s) => s.cancel);
  const [quantity, setQuantity] = useState(1);
  const isFree = event.price === null;
  const total = (event.price ?? 0) * quantity;
  const dateLabel = event.dateLabel ?? `${event.month} ${Number(event.day)}`;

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
        <DialogDescription>{event.venue}</DialogDescription>
      </DialogHeader>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-7">
        <dl className="grid gap-3 sm:grid-cols-3">
          <Fact icon={<CalendarDays size={14} />} label="Date" value={dateLabel} />
          <Fact icon={<Clock size={14} />} label="Time" value={event.time} />
          <Fact icon={<MapPin size={14} />} label="Where" value={event.city === "online" ? "Online" : event.venue.split(" · ")[0]} />
        </dl>
        <p className="mt-5 text-sm leading-relaxed text-foreground-muted">{event.description}</p>

        {booking ? (
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <CheckCircle2 size={18} className="mt-0.5 flex-shrink-0 text-emerald-400" />
            <div className="text-sm">
              <p className="font-bold text-foreground">
                You&apos;re going · {booking.quantity} {bookingNoun(event, booking.quantity)}
              </p>
              <p className="mt-0.5 text-foreground-muted">
                {isFree
                  ? "We'll send the details and a reminder the day before."
                  : `Reserved for ${formatEventPrice((event.price ?? 0) * booking.quantity)}. We'll email you when ticket sales open so you can pay.`}
              </p>
            </div>
          </div>
        ) : (
          !isFree && (
            <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-border-subtle bg-background p-4">
              <div>
                <p className="text-sm font-bold text-foreground">{formatEventPrice(event.price)} each</p>
                <p className="text-xs text-foreground-subtle">Up to {MAX_TICKETS} per person</p>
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
                  disabled={quantity >= MAX_TICKETS}
                  onClick={() => setQuantity((q) => q + 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-foreground transition-colors hover:bg-surface-overlay disabled:opacity-40"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          )
        )}
      </div>

      <DialogFooter>
        {booking ? (
          <button
            type="button"
            onClick={() => cancel(event.id)}
            className="text-xs font-bold text-foreground-muted transition-colors hover:text-red-400"
          >
            Cancel {isFree ? "RSVP" : "booking"}
          </button>
        ) : (
          <span className="text-xs text-foreground-subtle">
            {isFree ? "Free entry" : "Nothing is charged now"}
          </span>
        )}
        {!booking && (
          <button
            type="button"
            onClick={() => book(event.id, isFree ? 1 : quantity)}
            className="rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
          >
            {isFree
              ? "RSVP"
              : `Reserve ${quantity} ${bookingNoun(event, quantity)} · ${formatEventPrice(total)}`}
          </button>
        )}
      </DialogFooter>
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
