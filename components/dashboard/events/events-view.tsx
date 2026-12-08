"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, List, MapPin, Search } from "lucide-react";
import { EventDetailsDialog, useEventBooking } from "./event-details-dialog";
import { MyEvents } from "./my-events";
import { cn } from "@/lib/utils";
import {
  badgeText,
  badgeTone,
  cityLabels,
  formatEventPrice,
  typeLabels,
  type CityKey,
  type EventItem,
  type EventType,
} from "@/lib/events";

type Chip = "all" | "this-week" | "exhibitions" | "workshops" | "free" | "virtual";

const chips: { key: Chip; label: string }[] = [
  { key: "this-week", label: "This week" },
  { key: "exhibitions", label: "Exhibitions" },
  { key: "workshops", label: "Workshops" },
  { key: "free", label: "Free entry" },
  { key: "virtual", label: "Virtual" },
];

/**
 * Upcoming events, shared by artists and collectors. Pass `submitHref` to show the
 * "Host an event" button, and `mine` to list the viewer's own events above.
 */
export function EventsView({ events, mine = [], submitHref }: { events: EventItem[]; mine?: EventItem[]; submitHref?: string }) {
  const [search, setSearch] = useState("");
  const [activeChip, setActiveChip] = useState<Chip>("all");
  const [activeType, setActiveType] = useState<EventType | "all">("all");
  const [activeCity, setActiveCity] = useState<CityKey | "all">("all");
  const [view, setView] = useState<"list" | "calendar">("list");
  const [visibleCount, setVisibleCount] = useState(6);
  const [openEvent, setOpenEvent] = useState<EventItem | null>(null);
  const featuredEvent = events.find((e) => e.bannerUrl) ?? null;
  const featuredBooking = useEventBooking(featuredEvent?.id ?? "");

  const filtered = useMemo(() => {
    let list = events;

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((e) => [e.title, e.venue, e.hostName].some((s) => s.toLowerCase().includes(q)));
    }
    if (activeChip === "this-week") list = list.filter((e) => e.isThisWeek);
    else if (activeChip === "exhibitions") list = list.filter((e) => e.type === "exhibition");
    else if (activeChip === "workshops") list = list.filter((e) => e.type === "workshop");
    else if (activeChip === "free") list = list.filter((e) => e.price === null);
    else if (activeChip === "virtual") list = list.filter((e) => e.type === "virtual");

    if (activeType !== "all") list = list.filter((e) => e.type === activeType);
    if (activeCity !== "all") list = list.filter((e) => e.city === activeCity);

    return list;
  }, [events, search, activeChip, activeType, activeCity]);

  const visible = filtered.slice(0, visibleCount);
  const canLoadMore = visibleCount < filtered.length;

  function handleChipClick(key: Chip) {
    setActiveChip((c) => (c === key ? "all" : key));
    setVisibleCount(6);
  }

  function handleTypeClick(key: EventType) {
    setActiveType((t) => (t === key ? "all" : key));
    setVisibleCount(6);
  }

  function handleCityClick(key: CityKey) {
    setActiveCity((c) => (c === key ? "all" : key));
    setVisibleCount(6);
  }

  const typeCounts: Record<EventType, number> = {
    exhibition: events.filter((e) => e.type === "exhibition").length,
    fair: events.filter((e) => e.type === "fair").length,
    workshop: events.filter((e) => e.type === "workshop").length,
    talk: events.filter((e) => e.type === "talk").length,
    virtual: events.filter((e) => e.type === "virtual").length,
  };

  return (
    <div className="grid gap-7 lg:grid-cols-[220px_1fr]">
      {/* Filters sidebar */}
      <aside className="flex flex-col gap-6 lg:sticky lg:top-7 lg:self-start">
        <div>
          <p className="mb-2.5 px-1 text-xs font-bold uppercase tracking-wide text-foreground-subtle">Type</p>
          <div className="flex flex-col gap-0.5">
            {(Object.keys(typeLabels) as EventType[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => handleTypeClick(key)}
                className={cn(
                  "flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm font-semibold transition-colors",
                  activeType === key ? "bg-surface-raised text-foreground" : "text-foreground-muted hover:text-foreground"
                )}
              >
                {typeLabels[key]}
                <span className="text-xs font-medium text-foreground-subtle">{typeCounts[key]}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2.5 px-1 text-xs font-bold uppercase tracking-wide text-foreground-subtle">City</p>
          <div className="flex flex-col gap-0.5">
            {(Object.keys(cityLabels) as CityKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => handleCityClick(key)}
                className={cn(
                  "rounded-lg px-2.5 py-2 text-left text-sm font-semibold transition-colors",
                  activeCity === key ? "bg-surface-raised text-foreground" : "text-foreground-muted hover:text-foreground"
                )}
              >
                {cityLabels[key]}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="min-w-0">
        {/* Header */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-foreground sm:text-3xl">Events</h1>
            <p className="mt-1.5 text-sm text-foreground-muted">
              Exhibitions, workshops, talks and fairs hosted by artists on ArtSpace.
            </p>
          </div>
          {submitHref && (
            <Link
              href={submitHref}
              aria-label="Host an event"
              className="flex flex-shrink-0 items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
            >
              <span className="text-base leading-none">+</span>
              <span className="hidden sm:inline">Host an event</span>
            </Link>
          )}
        </div>

        {/* Search */}
        <div className="relative mb-6 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-subtle" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events, galleries, cities…"
            className="w-full rounded-xl border border-border bg-surface py-2.5 pl-9 pr-4 text-sm text-foreground placeholder-foreground-subtle outline-none transition focus:border-accent"
          />
        </div>

        <MyEvents events={mine} />

        {/* Featured event: the soonest one with a banner */}
        {featuredEvent && (
          <div className="relative mb-6 flex min-h-[220px] items-end overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-surface-overlay to-surface-raised p-7">
            <Image src={featuredEvent.bannerUrl!} alt="" fill sizes="(min-width: 1024px) 800px, 100vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/60 to-transparent" />
            <div className="relative max-w-lg">
              <div className="mb-3 flex flex-wrap items-center gap-2.5">
                <span className="rounded-full bg-gold px-3 py-1 text-[10px] font-bold text-gold-foreground">Coming up</span>
                <span className="text-xs font-semibold text-foreground-muted">
                  {featuredEvent.dateLabel ?? `${featuredEvent.month} ${Number(featuredEvent.day)}`} · {featuredEvent.venue}
                </span>
              </div>
              <h2 className="font-heading text-2xl font-extrabold leading-tight text-foreground sm:text-3xl">
                {featuredEvent.title}
              </h2>
              <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-foreground-muted">{featuredEvent.description}</p>
              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setOpenEvent(featuredEvent)}
                  className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
                >
                  {featuredBooking ? "You're going" : featuredEvent.own ? "View your event" : featuredEvent.cta}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Chips + view toggle */}
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {chips.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => handleChipClick(c.key)}
                className={cn(
                  "flex-shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                  activeChip === c.key
                    ? "bg-accent text-white"
                    : "border border-border-subtle bg-surface text-foreground-muted hover:text-foreground"
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="hidden flex-shrink-0 overflow-hidden rounded-lg border border-border-subtle sm:flex">
            <button
              type="button"
              onClick={() => setView("list")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-2 text-xs font-bold transition-colors",
                view === "list" ? "bg-surface-raised text-foreground" : "bg-surface text-foreground-muted hover:text-foreground"
              )}
            >
              <List size={13} />
              List
            </button>
            <button
              type="button"
              onClick={() => setView("calendar")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-2 text-xs font-bold transition-colors",
                view === "calendar" ? "bg-surface-raised text-foreground" : "bg-surface text-foreground-muted hover:text-foreground"
              )}
            >
              <CalendarDays size={13} />
              Calendar
            </button>
          </div>
        </div>

        {events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center">
            <p className="font-heading text-lg font-bold text-foreground">No upcoming events yet</p>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-foreground-muted">
              {submitHref
                ? "Host an exhibition, workshop or talk and collectors can RSVP or reserve places."
                : "When artists announce exhibitions, workshops and talks, they'll show up here."}
            </p>
            {submitHref && (
              <Link
                href={submitHref}
                className="mt-4 inline-block rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
              >
                Host an event
              </Link>
            )}
          </div>
        ) : view === "calendar" ? (
          filtered.length === 0 ? (
            <p className="py-16 text-center text-sm text-foreground-subtle">No events match these filters.</p>
          ) : (
            <EventCalendar events={filtered} onOpen={setOpenEvent} />
          )
        ) : visible.length === 0 ? (
          <p className="py-16 text-center text-sm text-foreground-subtle">No events match these filters.</p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((e) => (
              <EventCard key={e.id} event={e} onOpen={() => setOpenEvent(e)} />
            ))}
          </div>
        )}

        {view === "list" && canLoadMore && (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 6)}
              className="rounded-xl border border-border-subtle px-6 py-3 text-sm font-bold text-foreground transition-colors hover:bg-surface-raised"
            >
              See more events
            </button>
          </div>
        )}
      </div>

      <EventDetailsDialog event={openEvent} onClose={() => setOpenEvent(null)} />
    </div>
  );
}

function EventCard({ event: e, onOpen }: { event: EventItem; onOpen: () => void }) {
  const booking = useEventBooking(e.id);
  return (
    <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
      <div className="relative aspect-[16/10] bg-gradient-to-br from-surface-overlay to-surface-raised">
        {e.bannerUrl && <Image src={e.bannerUrl} alt="" fill sizes="(min-width: 1024px) 300px, 50vw" className="object-cover" />}
        <span className="absolute left-3 top-3 flex flex-col items-center rounded-xl border border-border-subtle bg-background px-3 py-1.5">
          <span className="font-heading text-lg font-extrabold leading-none text-foreground">{e.day}</span>
          <span className="text-[10px] font-semibold uppercase text-foreground-subtle">{e.month}</span>
        </span>
        <span
          className={cn(
            "absolute right-3 top-3 rounded-full border bg-background/85 px-2.5 py-1 text-[10px] font-bold",
            badgeTone[e.badge]
          )}
        >
          {badgeText[e.badge]}
        </span>
      </div>
      <div className="p-4">
        <button type="button" onClick={onOpen} className="block max-w-full text-left">
          <p className="truncate font-heading text-base font-bold text-foreground hover:text-accent">{e.title}</p>
        </button>
        <p className="mt-1 flex items-center gap-1.5 truncate text-xs font-medium text-foreground-subtle">
          <MapPin size={12} className="flex-shrink-0" />
          <span className="truncate">{e.venue}</span>
        </p>
        <p className="mt-1 truncate text-xs text-foreground-subtle">
          Hosted by{" "}
          <Link href={`/u/${e.hostUsername}`} className="font-semibold text-foreground-muted hover:text-accent">
            {e.own ? "you" : e.hostName}
          </Link>
        </p>
        <div className="mt-3.5 flex items-center justify-between gap-2">
          <span className={cn("text-sm font-bold", e.price === null ? "text-emerald-400" : "text-foreground")}>
            {e.tiers.length > 1 ? "From " : ""}
            {formatEventPrice(e.price)}
          </span>
          <EventCta event={e} booked={Boolean(booking)} onOpen={onOpen} />
        </div>
      </div>
    </div>
  );
}

function EventCta({ event, booked, onOpen }: { event: EventItem; booked: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "flex flex-shrink-0 items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold transition-colors",
        booked
          ? "border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
          : "border-border-subtle text-foreground hover:bg-surface-overlay"
      )}
    >
      {booked && <CheckCircle2 size={13} />}
      {booked ? "Going" : event.cta}
    </button>
  );
}

/** Events grouped by month, in date order. */
function EventCalendar({ events: list, onOpen }: { events: EventItem[]; onOpen: (e: EventItem) => void }) {
  const months: { month: string; items: EventItem[] }[] = [];
  for (const e of list) {
    const key = e.startDate.slice(0, 7);
    const group = months.find((m) => m.month === key);
    if (group) group.items.push(e);
    else months.push({ month: key, items: [e] });
  }

  return (
    <div className="flex flex-col gap-7">
      {months.map(({ month, items }) => (
        <section key={month}>
          <h2 className="mb-3 font-heading text-lg font-extrabold text-foreground">{monthName(month)}</h2>
          <ul className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface">
            {items.map((e) => (
              <CalendarRow key={e.id} event={e} onOpen={() => onOpen(e)} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function CalendarRow({ event: e, onOpen }: { event: EventItem; onOpen: () => void }) {
  const booking = useEventBooking(e.id);
  return (
    <li className="flex items-center gap-4 px-4 py-3.5">
      <span className="flex w-10 flex-shrink-0 flex-col items-center">
        <span className="font-heading text-lg font-extrabold leading-none text-foreground">{e.day}</span>
        <span className="text-[10px] font-semibold uppercase text-foreground-subtle">{e.month}</span>
      </span>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onOpen} className="block max-w-full text-left">
          <p className="truncate text-sm font-bold text-foreground hover:text-accent">{e.title}</p>
        </button>
        <p className="truncate text-xs text-foreground-subtle">
          {e.time} · {e.venue}
        </p>
      </div>
      <span
        className={cn(
          "hidden flex-shrink-0 text-sm font-bold sm:inline",
          e.price === null ? "text-emerald-400" : "text-foreground"
        )}
      >
        {formatEventPrice(e.price)}
      </span>
      <EventCta event={e} booked={Boolean(booking)} onOpen={onOpen} />
    </li>
  );
}

/** "2026-07" as "July 2026". */
function monthName(key: string) {
  return new Date(`${key}-01T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}
