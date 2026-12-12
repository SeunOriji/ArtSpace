import "server-only";
import { db } from "@/lib/db";

export interface BlockedPerson {
  userId: string;
  username: string;
  name: string;
  avatarUrl: string | null;
}

/** Whether `blockerId` has blocked `otherId`. */
export async function hasBlocked(blockerId: string, otherId: string): Promise<boolean> {
  const [r] = (await db()`select has_blocked(${blockerId}, ${otherId}) as blocked`) as { blocked: boolean }[];
  return r?.blocked === true;
}

/** The people this person has blocked, newest first. */
export async function listBlocked(userId: string): Promise<BlockedPerson[]> {
  const rows = (await db()`
    select p.user_id, p.username, p.display_name, p.avatar_url
    from blocks b join profiles p on p.user_id = b.blocked_id
    where b.blocker_id = ${userId} order by b.created_at desc`) as Record<string, unknown>[];
  return rows.map((r) => ({
    userId: r.user_id as string,
    username: r.username as string,
    name: (r.display_name as string) || (r.username as string),
    avatarUrl: (r.avatar_url as string | null) ?? null,
  }));
}
