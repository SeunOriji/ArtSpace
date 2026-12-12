"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { asUser, asViewer } from "@/lib/db";
import { ensureCurrentProfile } from "@/lib/profiles";
import { commented, notifyAfter } from "@/lib/notify";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ServerComment {
  id: string;
  authorId: string;
  author: string;
  username: string;
  avatarUrl: string | null;
  text: string;
  createdAt: string;
  canDelete: boolean;
}

type Result = { ok: true } | { ok: false; error: string };

async function signedInUser() {
  const { userId } = await auth();
  if (!userId) return null;
  // Likes and comments reference profiles, so make sure one exists.
  await ensureCurrentProfile();
  return userId;
}

/** The works the signed-in person has liked and saved. Empty when signed out. */
export async function getMyInteractions(): Promise<{ liked: string[]; saved: string[] }> {
  const { userId } = await auth();
  if (!userId) return { liked: [], saved: [] };
  const [liked, saved] = await asUser(userId, (sql) => [
    sql`select work_id from work_likes where user_id = ${userId}`,
    sql`select work_id from work_saves where user_id = ${userId}`,
  ]);
  return {
    liked: (liked as { work_id: string }[]).map((r) => r.work_id),
    saved: (saved as { work_id: string }[]).map((r) => r.work_id),
  };
}

async function setFlag(table: "work_likes" | "work_saves", workId: string, on: boolean): Promise<Result> {
  if (!UUID.test(workId)) return { ok: false, error: "That work doesn't exist." };
  const userId = await signedInUser();
  if (!userId) return { ok: false, error: "Sign in first." };
  try {
    await asUser(userId, (sql) => [
      on
        ? sql.query(`insert into ${table} (user_id, work_id) values ($1, $2) on conflict do nothing`, [userId, workId])
        : sql.query(`delete from ${table} where user_id = $1 and work_id = $2`, [userId, workId]),
    ]);
  } catch {
    return { ok: false, error: "That work can't be found." };
  }
  if (table === "work_saves") revalidatePath("/collector/saved");
  revalidatePath(`/works/${workId}`);
  return { ok: true };
}

export async function setLike(workId: string, liked: boolean) {
  return setFlag("work_likes", workId, liked);
}

export async function setSave(workId: string, saved: boolean) {
  return setFlag("work_saves", workId, saved);
}

export async function reportWork(workId: string, reason = ""): Promise<Result> {
  if (!UUID.test(workId)) return { ok: false, error: "That work doesn't exist." };
  const userId = await signedInUser();
  if (!userId) return { ok: false, error: "Sign in first." };
  if (!(await allow(userId, "report"))) return { ok: false, error: SLOW_DOWN };
  try {
    await asUser(userId, (sql) => [
      sql`insert into work_reports (user_id, work_id, reason) values (${userId}, ${workId}, ${reason.slice(0, 500)})
          on conflict do nothing`,
    ]);
  } catch {
    return { ok: false, error: "That work can't be found." };
  }
  return { ok: true };
}

export async function getComments(workId: string): Promise<ServerComment[]> {
  if (!UUID.test(workId)) return [];
  const { userId } = await auth();
  const [rows] = await asViewer(userId, (sql) => [
    sql`select c.id, c.author_id, c.body, c.created_at, p.username, p.display_name, p.avatar_url, a.artist_id
        from work_comments c
        join profiles p on p.user_id = c.author_id
        join artworks a on a.id = c.work_id
        where c.work_id = ${workId}
        order by c.created_at
        limit 200`,
  ]);
  return (rows as Record<string, string>[]).map((r) => ({
    id: r.id,
    authorId: r.author_id,
    author: r.display_name || r.username,
    username: r.username,
    avatarUrl: r.avatar_url || null,
    text: r.body,
    createdAt: new Date(r.created_at).toISOString(),
    canDelete: !!userId && (r.author_id === userId || r.artist_id === userId),
  }));
}

export async function addComment(
  workId: string,
  text: string
): Promise<{ ok: true; comment: ServerComment } | { ok: false; error: string }> {
  const body = text.trim();
  if (!body) return { ok: false, error: "Write something first." };
  if (body.length > 500) return { ok: false, error: "Keep comments under 500 characters." };
  if (!UUID.test(workId)) return { ok: false, error: "That work doesn't exist." };
  const userId = await signedInUser();
  if (!userId) return { ok: false, error: "Sign in to comment." };
  if (!(await allow(userId, "comment"))) return { ok: false, error: SLOW_DOWN };
  try {
    await asUser(userId, (sql) => [
      sql`insert into work_comments (work_id, author_id, body) values (${workId}, ${userId}, ${body})`,
    ]);
  } catch {
    return { ok: false, error: "Comments are closed on this work." };
  }
  revalidatePath(`/works/${workId}`);
  notifyAfter(() => commented(workId, userId));
  const all = await getComments(workId);
  const mine = all.filter((c) => c.authorId === userId).at(-1);
  return mine ? { ok: true, comment: mine } : { ok: false, error: "Couldn't post the comment." };
}

export async function deleteComment(commentId: string): Promise<Result> {
  if (!UUID.test(commentId)) return { ok: false, error: "That comment doesn't exist." };
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  const [rows] = await asUser(userId, (sql) => [
    sql`delete from work_comments where id = ${commentId} returning work_id`,
  ]);
  const row = (rows as { work_id: string }[])[0];
  if (!row) return { ok: false, error: "You can't delete that comment." };
  revalidatePath(`/works/${row.work_id}`);
  return { ok: true };
}
