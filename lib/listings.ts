import "server-only";
import type { CollectorWork, ShipFrom } from "@/lib/collector-works";
import { getPublishedArtworks, MEDIUMS, type ArtworkRecord } from "@/lib/artworks-db";

const COUNTRIES: ShipFrom[] = ["Nigeria", "Ghana", "Kenya"];
const NEW_FOR_MS = 14 * 24 * 60 * 60 * 1000;

/** A timed drop that hasn't been released yet. */
export function isUpcoming(w: Pick<ArtworkRecord, "releaseAt">, now = Date.now()) {
  return Boolean(w.releaseAt && new Date(w.releaseAt).getTime() > now);
}

/** A published work in the shape the collector pages use. Null when it can't be bought. */
export function toListing(w: ArtworkRecord, now = Date.now()): CollectorWork | null {
  const left = w.editionSize ? w.editionSize - w.editionsSold : 1;
  if (w.status !== "published" || !w.forSale || !w.price || left < 1) return null;
  // A timed drop can't be bought before its release.
  if (w.releaseAt && new Date(w.releaseAt).getTime() > now) return null;
  const isNew = w.publishedAt ? now - new Date(w.publishedAt).getTime() < NEW_FOR_MS : false;
  const [city = "", ...rest] = w.artistLocation.split(",").map((s) => s.trim());
  const country = COUNTRIES.find((c) => [city, ...rest].includes(c)) ?? null;
  return {
    id: w.id,
    title: w.title,
    artist: w.artistName,
    medium: w.medium,
    mediumLabel: w.materials || MEDIUMS[w.medium],
    price: w.price,
    tag: w.editionSize ? `Edition · ${left} left` : isNew ? "New" : "Original",
    tagTone: w.editionSize ? "gold" : isNew ? "accent" : "muted",
    city: city && city !== country ? city : "",
    country,
    edition: w.editionSize ? `Edition of ${w.editionSize}` : "Original · 1 of 1",
    isNew,
    isLimited: Boolean(w.editionSize),
    trending: 0,
    image: w.imageUrl,
    imageLarge: w.imageUrl,
    href: `/works/${w.id}`,
  };
}

/** Works for sale right now, newest first. */
export async function getListings(viewerId: string | null) {
  const now = Date.now();
  return (await getPublishedArtworks(viewerId)).map((w) => toListing(w, now)).filter((w): w is CollectorWork => w !== null);
}
