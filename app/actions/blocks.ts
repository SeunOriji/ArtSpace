"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { listBlocked, type BlockedPerson } from "@/lib/blocks";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";

type Result = { ok: true } | { ok: false; error: string };

async function target(username: string) {
  const handle = username.trim().replace(/^@/, "").toLowerCase();
  const [row] = (await db()`select user_id, username from profiles where username = ${handle}`) as { user_id: string; username: string }[];
  return row ?? null;
}

/**
 * Blocks someone (Terms 4.5). They stop seeing this person's work, posts and events, and can't follow, message,
 * comment on or commission them. Any follow between the two ends. The blocked person is not told.
 */
export async function blockUser(username: string): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  if (!(await allow(userId, "block"))) return { ok: false, error: SLOW_DOWN };
  const them = await target(username);
  if (!them) return { ok: false, error: "That person couldn't be found." };
  if (them.user_id === userId) return { ok: false, error: "You can't block yourself." };
  const sql = db();
  await sql.transaction([
    sql`insert into blocks (blocker_id, blocked_id) values (${userId}, ${them.user_id}) on conflict do nothing`,
    sql`delete from follows where (follower_id = ${userId} and artist_id = ${them.user_id})
                               or (follower_id = ${them.user_id} and artist_id = ${userId})`,
  ]);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function unblockUser(username: string): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  if (!(await allow(userId, "block"))) return { ok: false, error: SLOW_DOWN };
  const them = await target(username);
  if (!them) return { ok: false, error: "That person couldn't be found." };
  await db()`delete from blocks where blocker_id = ${userId} and blocked_id = ${them.user_id}`;
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function getBlockedPeople(): Promise<BlockedPerson[]> {
  const { userId } = await auth();
  return userId ? listBlocked(userId) : [];
}
