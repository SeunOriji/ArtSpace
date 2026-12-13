import "server-only";
import { db } from "@/lib/db";
import { getPublishedArtworks, type ArtworkRecord } from "@/lib/artworks-db";

type Row = Record<string, unknown>;

export interface FeedAuthor {
  name: string;
  username: string;
  avatarUrl: string | null;
  role: "artist" | "collector" | "admin";
}

export type FeedItem =
  | { kind: "work"; id: string; at: string; work: ArtworkRecord; author: FeedAuthor }
  | { kind: "post"; id: string; at: string; post: { id: string; body: string; imageUrl: string | null }; author: FeedAuthor; own: boolean };

export interface SuggestedArtist {
  username: string;
  name: string;
  avatarUrl: string | null;
  location: string;
  works: number;
}

const iso = (v: unknown) => new Date(v as string).toISOString();

function author(r: Row): FeedAuthor {
  return {
    name: (r.display_name as string) || (r.username as string),
    username: r.username as string,
    avatarUrl: (r.avatar_url as string | null) ?? null,
    role: r.role as FeedAuthor["role"],
  };
}

/**
 * The newest published works and posts, newest first: everyone's, or with `only`, just those
 * people's (the artists someone follows).
 */
export async function getFeed(viewerId: string | null, limit = 40, only?: string[]): Promise<FeedItem[]> {
  const sql = db();
  if (only && only.length === 0) return [];
  const [works, posts] = await Promise.all([
    getPublishedArtworks(viewerId, limit, only),
    sql`select p.id, p.author_id, p.body, p.image_url, p.created_at, a.username, a.display_name, a.avatar_url, a.role
        from posts p join profiles a on a.user_id = p.author_id
        where p.hidden_at is null and can_make(p.author_id) and not has_blocked(p.author_id, ${viewerId})
          and (not p.mature or p.author_id = ${viewerId} or exists (select 1 from adult_confirmations where user_id = ${viewerId}))
          and (${only ?? null}::text[] is null or p.author_id = any(${only ?? null}::text[]))
        order by p.created_at desc limit ${limit}` as Promise<Row[]>,
  ]);

  const artistIds = [...new Set(works.map((w) => w.artistId))];
  const artists = artistIds.length
    ? ((await sql`select user_id, username, display_name, avatar_url, role from profiles where user_id = any(${artistIds})`) as Row[])
    : [];
  const byId = new Map(artists.map((a) => [a.user_id as string, author(a)]));

  const items: FeedItem[] = [
    ...works.map((w) => ({
      kind: "work" as const,
      id: `work-${w.id}`,
      at: w.publishedAt ?? w.createdAt,
      work: w,
      author: byId.get(w.artistId) ?? { name: w.artistName, username: w.artistUsername, avatarUrl: null, role: "artist" as const },
    })),
    ...posts.map((p) => ({
      kind: "post" as const,
      id: `post-${p.id}`,
      at: iso(p.created_at),
      post: { id: p.id as string, body: p.body as string, imageUrl: (p.image_url as string | null) ?? null },
      author: author(p),
      own: p.author_id === viewerId,
    })),
  ];
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

/** Artists with the most published work, leaving out the viewer. */
export async function getSuggestedArtists(viewerId: string | null, limit = 5): Promise<SuggestedArtist[]> {
  const rows = (await db()`
    select p.username, p.display_name, p.avatar_url, p.location, count(a.id) as works
    from profiles p join artworks a on a.artist_id = p.user_id and a.status <> 'draft' and a.hidden_at is null
    where p.role = 'artist' and can_make(p.user_id) and p.user_id is distinct from ${viewerId}
      and not has_blocked(p.user_id, ${viewerId})
    group by p.user_id order by count(a.id) desc, max(a.published_at) desc nulls last limit ${limit}`) as Row[];
  return rows.map((r) => ({
    username: r.username as string,
    name: (r.display_name as string) || (r.username as string),
    avatarUrl: (r.avatar_url as string | null) ?? null,
    location: (r.location as string) ?? "",
    works: Number(r.works),
  }));
}
