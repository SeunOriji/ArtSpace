import type { CartItem } from "@/store/cart.store";

export type CollectorMedium = "painting" | "sculpture" | "photography" | "textile" | "ceramic" | "print" | "digital" | "mixed";
export type ShipFrom = "Nigeria" | "Ghana" | "Kenya";

export interface CollectorWork {
  id: string;
  title: string;
  artist: string;
  medium: CollectorMedium;
  mediumLabel: string;
  price: number;
  tag: string;
  tagTone: "gold" | "accent" | "green" | "muted";
  city: string;
  /** Null when the artist's location isn't one of the countries collectors can filter by. */
  country: ShipFrom | null;
  edition: string;
  isNew?: boolean;
  isLimited?: boolean;
  followed?: boolean;
  trending: number;
  image?: string;
  imageLarge?: string;
  /** A real listing from an artist on ArtSpace, with its own page. */
  href?: string;
}

export { SHIPPING_PER_ITEM } from "@/lib/pricing";

export function collectorWorkToCartItem(w: CollectorWork): CartItem {
  return {
    id: w.id,
    title: w.title,
    artist: w.artist,
    mediumLabel: w.mediumLabel,
    price: w.price,
    image: w.image,
    city: w.city,
    edition: w.edition,
  };
}
