import "server-only";
import { cache } from "react";
import { asViewer } from "@/lib/db";

export const MEDIUMS = {
  painting: "Painting",
  sculpture: "Sculpture",
  photography: "Photography",
  textile: "Textile",
  ceramic: "Ceramic",
  print: "Print",
  digital: "Digital",
  mixed: "Mixed media",
} as const;
export type Medium = keyof typeof MEDIUMS;

export interface ProcessShot {
  url: string;
  label: string;
}

export interface ArtworkRecord {
  id: string;
  artistId: string;
  status: "draft" | "published" | "sold";
  title: string;
  description: string;
  medium: Medium;
  materials: string;
  year: number | null;
  dimensions: string;
  editionSize: number | null;
  editionsSold: number;
  forSale: boolean;
  mature: boolean;
  price: number | null;
  imageUrl: string;
  processShots: ProcessShot[];
  craftVideoUrl: string | null;
  createdAt: string;
  publishedAt: string | null;
  /** For a timed drop: when it can first be bought. */
  releaseAt: string | null;
  /** From the artist's profile. */
  artistName: string;
  artistUsername: string;
  artistLocation: string;
  likeCount: number;
  commentCount: number;
  /** Whether the person viewing has liked it. */
  likedByViewer: boolean;
}

type Row = Record<string, unknown>;

function toArtwork(r: Row): ArtworkRecord {
  return {
    id: r.id as string,
    artistId: r.artist_id as string,
    status: r.status as ArtworkRecord["status"],
    title: r.title as string,
    description: r.description as string,
    medium: r.medium as Medium,
    materials: r.materials as string,
    year: (r.year as number | null) ?? null,
    dimensions: r.dimensions as string,
    editionSize: (r.edition_size as number | null) ?? null,
    editionsSold: r.editions_sold as number,
    forSale: r.for_sale as boolean,
    mature: r.mature === true,
    price: r.price === null ? null : Number(r.price),
    imageUrl: r.image_url as string,
    processShots: (r.process_shots as ProcessShot[]) ?? [],
    craftVideoUrl: (r.craft_video_url as string | null) ?? null,
    createdAt: new Date(r.created_at as string).toISOString(),
    publishedAt: r.published_at ? new Date(r.published_at as string).toISOString() : null,
    releaseAt: r.release_at ? new Date(r.release_at as string).toISOString() : null,
    artistName: (r.display_name as string) || (r.username as string),
    artistUsername: r.username as string,
    artistLocation: (r.location as string) ?? "",
    likeCount: Number(r.like_count ?? 0),
    commentCount: Number(r.comment_count ?? 0),
    likedByViewer: Boolean(r.liked_by_viewer),
  };
}

// Columns visitors may read (row-level security picks the rows).
const COLUMNS = `a.id, a.artist_id, a.status, a.title, a.description, a.medium, a.materials, a.year,
  a.dimensions, a.edition_size, a.editions_sold, a.for_sale, a.mature, a.price, a.image_url, a.process_shots,
  a.craft_video_url, a.created_at, a.published_at, a.release_at, p.display_name, p.username, p.location,
  (select count(*) from work_likes l where l.work_id = a.id) as like_count,
  (select count(*) from work_comments c where c.work_id = a.id) as comment_count,
  exists (select 1 from work_likes l where l.work_id = a.id
          and l.user_id = current_setting('app.user_id', true)) as liked_by_viewer`;

/** One work, if the viewer may see it (published, sold, or their own draft). */
export const getArtwork = cache(async (id: string, viewerId: string | null) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [rows] = await asViewer(viewerId, (sql) => [
    sql.query(`select ${COLUMNS} from artworks a join profiles p on p.user_id = a.artist_id where a.id = $1`, [id]),
  ]);
  return rows[0] ? toArtwork(rows[0]) : null;
});

/** An artist's works, newest first. Drafts are included only for the artist themself. */
export async function getArtworksByArtist(artistId: string, viewerId: string | null) {
  const [rows] = await asViewer(viewerId, (sql) => [
    sql.query(
      `select ${COLUMNS} from artworks a join profiles p on p.user_id = a.artist_id
       where a.artist_id = $1 order by a.created_at desc limit 200`,
      [artistId]
    ),
  ]);
  return rows.map(toArtwork);
}

/** Newest published works from every artist, for the marketplace and Discover. */
/** The newest published works, from everyone or only from `artistIds`. */
export async function getPublishedArtworks(viewerId: string | null, limit = 60, artistIds?: string[]) {
  const [rows] = await asViewer(viewerId, (sql) => [
    sql.query(
      `select ${COLUMNS} from artworks a join profiles p on p.user_id = a.artist_id
       where a.status <> 'draft' and ($2::text[] is null or a.artist_id = any($2::text[]))
       order by a.published_at desc limit $1`,
      [limit, artistIds ?? null]
    ),
  ]);
  return rows.map(toArtwork);
}

/** Works the viewer has saved, most recently saved first. */
export async function getSavedArtworks(viewerId: string) {
  const [rows] = await asViewer(viewerId, (sql) => [
    sql.query(
      `select ${COLUMNS} from work_saves s
       join artworks a on a.id = s.work_id
       join profiles p on p.user_id = a.artist_id
       where s.user_id = $1 order by s.created_at desc limit 200`,
      [viewerId]
    ),
  ]);
  return rows.map(toArtwork);
}

export function editionLabel(w: Pick<ArtworkRecord, "editionSize" | "editionsSold">) {
  return w.editionSize ? `Edition of ${w.editionSize} · ${w.editionSize - w.editionsSold} left` : "Original · 1 of 1";
}
