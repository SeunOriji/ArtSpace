import "server-only";
import { getPublishedArtworks } from "@/lib/artworks-db";
import { toListing } from "@/lib/listings";
import type { CollectorWork } from "@/lib/collector-works";

export interface Drop {
  id: string;
  work: CollectorWork;
  name: string;
  note: string;
  editionSize: number;
  /** Editions already bought. */
  claimed: number;
}

/** Limited editions on sale right now, the most recently released first. */
export async function getLiveDrops(viewerId: string | null): Promise<Drop[]> {
  const now = Date.now();
  const drops: Drop[] = [];
  for (const w of await getPublishedArtworks(viewerId, 200)) {
    if (!w.editionSize) continue;
    const work = toListing(w, now);
    if (!work) continue;
    drops.push({ id: w.id, work, name: w.title, note: w.description, editionSize: w.editionSize, claimed: w.editionsSold });
  }
  return drops;
}
