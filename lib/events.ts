/** Event listings shown to artists and collectors. */

export type EventType = "exhibition" | "fair" | "workshop" | "talk" | "virtual";
export type EventBadge = "official" | "verified" | "virtual";
export type CityKey = "lagos" | "accra" | "nairobi" | "online";

export interface EventItem {
  id: string;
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
  price: number | null;
  cta: string;
  description: string;
  isThisWeek?: boolean;
}

export const events: EventItem[] = [
  { id: "1", day: "26", month: "Jun", title: "New Voices: Group Show", venue: "Rele Gallery · Lagos", city: "lagos", type: "exhibition", badge: "verified", price: 5_000, cta: "Tickets", isThisWeek: true, time: "6:00 pm", description: "Twelve artists in their first gallery show, picked from this year's ArtSpace open call. Paintings, photography and two sculpture installations." },
  { id: "2", day: "02", month: "Jul", title: "Clay & Fire Workshop", venue: "Nike Art Gallery · Lagos", city: "lagos", type: "workshop", badge: "official", price: 15_000, cta: "Book", time: "10:00 am", description: "A full-day hand-building session with a master potter. Clay, glazes and firing are included; you take your fired pieces home a week later." },
  { id: "3", day: "05", month: "Jul", title: "Diaspora Collectors Talk", venue: "Online · Live stream", city: "online", type: "virtual", badge: "virtual", price: null, cta: "RSVP", time: "7:00 pm WAT", description: "Three collectors living abroad talk about buying African art from a distance: shipping, certificates and getting to know artists online." },
  { id: "4", day: "11", month: "Jul", title: "Textile Traditions", venue: "Centre for Contemporary Art", city: "lagos", type: "exhibition", badge: "verified", price: null, cta: "RSVP", isThisWeek: true, time: "11:00 am", description: "Adire, aso-oke and kente from the 1950s to now, shown next to contemporary works that borrow from them." },
  { id: "5", day: "18", month: "Jul", title: "Accra Art Night", venue: "Gallery 1957 · Accra", city: "accra", type: "fair", badge: "official", price: 8_000, cta: "Tickets", time: "5:00 pm", description: "A night market of studios and galleries across Accra, with live music and late opening at Gallery 1957." },
  { id: "6", day: "24", month: "Jul", title: "Portfolio Review Clinic", venue: "Online · Zoom", city: "online", type: "virtual", badge: "virtual", price: 3_000, cta: "Book", time: "4:00 pm WAT", description: "Bring up to ten works. Two curators give each artist fifteen minutes of feedback on selection, pricing and presentation." },
  { id: "7", day: "01", month: "Aug", title: "Nairobi Print Fair", venue: "Circle Art Gallery · Nairobi", city: "nairobi", type: "fair", badge: "verified", price: 4_000, cta: "Tickets", time: "10:00 am", description: "Screen prints, linocuts and etchings from thirty East African printmakers, most priced under ₦100,000." },
  { id: "8", day: "06", month: "Aug", title: "Bronze & Bead: Artist Talk", venue: "Terra Kulture · Lagos", city: "lagos", type: "talk", badge: "verified", price: null, cta: "RSVP", time: "3:00 pm", description: "Sculptor Tunde Adeyemi talks about lost-wax casting and the bead traditions in his recent bronzes, followed by Q&A." },
  { id: "9", day: "14", month: "Aug", title: "Watercolor Weekend", venue: "Nike Art Gallery · Lagos", city: "lagos", type: "workshop", badge: "official", price: 12_000, cta: "Book", time: "9:00 am", description: "Two mornings of watercolour technique for beginners and improvers. Paper and paints are provided." },
];

/** The fair promoted at the top of the events page. */
export const featuredEvent: EventItem = {
  id: "lcaf-2026",
  day: "24",
  month: "Jun",
  dateLabel: "Jun 24 – Jul 2",
  time: "10:00 am – 8:00 pm daily",
  title: "Lagos Contemporary Art Fair 2026",
  venue: "Federal Palace · Lagos",
  city: "lagos",
  type: "fair",
  badge: "official",
  price: 10_000,
  cta: "Tickets",
  description:
    "120 galleries, 400 artists, and the continent's biggest collectors — under one roof at the Federal Palace.",
};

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
};

export const badgeTone: Record<EventBadge, string> = {
  official: "border-gold/40 text-gold",
  verified: "border-border-subtle text-foreground-muted",
  virtual: "border-blue-400/40 text-blue-400",
};

export const badgeText: Record<EventBadge, string> = {
  official: "Official",
  verified: "Verified",
  virtual: "Virtual",
};

export function formatEventPrice(price: number | null): string {
  return price === null ? "Free" : `₦${price.toLocaleString("en-NG")}`;
}
