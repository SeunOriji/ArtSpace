import "server-only";
import { db } from "@/lib/db";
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

export interface UpcomingDrop {
  id: string;
  name: string;
  note: string;
  artist: string;
  imageUrl: string;
  price: number;
  editionSize: number;
  releaseAt: string;
  /** Whether the viewer asked to be emailed when it's released. */
  reminding: boolean;
}

/**
 * Limited editions on sale now (most recently released first), and timed drops that haven't
 * been released yet (soonest first).
 */
export async function getDrops(viewerId: string | null): Promise<{ live: Drop[]; upcoming: UpcomingDrop[] }> {
  const now = Date.now();
  const works = await getPublishedArtworks(viewerId, 200);
  const reminders = viewerId
    ? new Set(((await db()`select work_id from drop_reminders where user_id = ${viewerId}`) as { work_id: string }[]).map((r) => r.work_id))
    : new Set<string>();

  const live: Drop[] = [];
  const upcoming: UpcomingDrop[] = [];
  for (const w of works) {
    if (!w.editionSize) continue;
    if (w.releaseAt && new Date(w.releaseAt).getTime() > now) {
      if (w.status === "published" && w.forSale && w.price) {
        upcoming.push({
          id: w.id,
          name: w.title,
          note: w.description,
          artist: w.artistName,
          imageUrl: w.imageUrl,
          price: w.price,
          editionSize: w.editionSize,
          releaseAt: w.releaseAt,
          reminding: reminders.has(w.id),
        });
      }
      continue;
    }
    const work = toListing(w, now);
    if (!work) continue;
    live.push({ id: w.id, work, name: w.title, note: w.description, editionSize: w.editionSize, claimed: w.editionsSold });
  }
  upcoming.sort((a, b) => a.releaseAt.localeCompare(b.releaseAt));
  return { live, upcoming };
}
