/** Event listings shown to artists and collectors. Shared by server and client code. */

export type EventType = "exhibition" | "fair" | "workshop" | "talk" | "virtual";
export type EventBadge = "verified" | "virtual" | "community";
export type CityKey = "lagos" | "accra" | "nairobi" | "online" | "elsewhere";
export type EventStatus = "draft" | "published" | "cancelled";

export interface TicketTier {
  name: string;
  price: number;
  available: number;
}

export interface EventItem {
  id: string;
  /** ISO date the event starts, for sorting. */
  startDate: string;
  day: string;
  month: string;
  /** Shown instead of day and month when the event runs over several days. */
  dateLabel?: string;
  time: string;
  title: string;
  venue: string;
  city: CityKey;
  type: EventType;
  badge: EventBadge;
  /** The cheapest ticket, or null when entry is free. */
  price: number | null;
  tiers: TicketTier[];
  cta: string;
  description: string;
  isThisWeek?: boolean;
  bannerUrl: string | null;
  hostName: string;
  hostUsername: string;
  status: EventStatus;
  /** The viewer is hosting it. */
  own: boolean;
  /** Places reserved by everyone so far. */
  taken: number;
  /** Total places, or null when there's no limit. */
  capacity: number | null;
}

export const typeLabels: Record<EventType, string> = {
  exhibition: "Exhibitions",
  fair: "Fairs & markets",
  workshop: "Workshops",
  talk: "Talks",
  virtual: "Virtual",
};

export const cityLabels: Record<CityKey, string> = {
  lagos: "Lagos",
  accra: "Accra",
  nairobi: "Nairobi",
  online: "Online",
  elsewhere: "Elsewhere",
};

export const badgeTone: Record<EventBadge, string> = {
  verified: "border-gold/40 text-gold",
  community: "border-border-subtle text-foreground-muted",
  virtual: "border-blue-400/40 text-blue-400",
};

export const badgeText: Record<EventBadge, string> = {
  verified: "Verified artist",
  community: "Artist event",
  virtual: "Online",
};

export function formatEventPrice(price: number | null): string {
  return price === null ? "Free" : `₦${price.toLocaleString("en-NG")}`;
}

/** Places still free, or null when there's no limit. */
export function placesLeft(e: Pick<EventItem, "capacity" | "taken">): number | null {
  return e.capacity === null ? null : Math.max(0, e.capacity - e.taken);
}
