"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { asUser, db } from "@/lib/db";
import { ensureCurrentProfile } from "@/lib/profiles";
import { followed, notifyAfter } from "@/lib/notify";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";
import { standingError } from "@/lib/standing";

type Result = { ok: true; followers: number } | { ok: false; error: string };

/** Follows or unfollows an artist, by username. Returns their new follower count. */
export async function setFollow(artistUsername: string, follow: boolean): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in to follow artists." };
  {
    const blocked = await standingError(userId, "make");
    if (blocked) return { ok: false, error: blocked };
  }
  if (!(await allow(userId, "follow"))) return { ok: false, error: SLOW_DOWN };
  await ensureCurrentProfile();
  const [artist] = (await db()`select user_id, role from profiles where username = ${artistUsername.trim().toLowerCase()} and can_make(user_id) and not has_blocked(user_id, ${userId})`) as Record<
    string,
    unknown
  >[];
  if (!artist || artist.role !== "artist") return { ok: false, error: "That artist couldn't be found." };
  const artistId = artist.user_id as string;
  if (artistId === userId) return { ok: false, error: "You can't follow yourself." };

  const [, counted] = await asUser(userId, (sql) => [
    follow
      ? sql`insert into follows (follower_id, artist_id) values (${userId}, ${artistId}) on conflict do nothing`
      : sql`delete from follows where follower_id = ${userId} and artist_id = ${artistId}`,
    sql`select count(*) as n from follows where artist_id = ${artistId}`,
  ]);
  revalidatePath(`/u/${artistUsername}`);
  revalidatePath("/collector");
  revalidatePath("/dashboard/feed");
  if (follow) notifyAfter(() => followed(artistId, userId));
  return { ok: true, followers: Number((counted as Record<string, unknown>[])[0]?.n ?? 0) };
}
