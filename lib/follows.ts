import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";

type Row = Record<string, unknown>;

/** How many people follow an artist, and whether the viewer is one of them. */
export const getFollowState = cache(async (artistId: string, viewerId: string | null) => {
  const [r] = (await db()`
    select (select count(*) from follows where artist_id = ${artistId}) as followers,
           exists (select 1 from follows where artist_id = ${artistId} and follower_id = ${viewerId ?? ""}) as following`) as Row[];
  return { followers: Number(r?.followers ?? 0), following: r?.following === true };
});

/** The artists the viewer follows. */
export const getFollowedIds = cache(async (viewerId: string | null): Promise<string[]> => {
  if (!viewerId) return [];
  const rows = (await db()`select artist_id from follows where follower_id = ${viewerId}`) as Row[];
  return rows.map((r) => r.artist_id as string);
});
