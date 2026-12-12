import "server-only";
import { db } from "@/lib/db";

/**
 * How often one person may do each action. Generous for real use, tight enough that a script
 * can't flood other people with comments, messages, emails or uploads.
 */
const LIMITS = {
  comment: { max: 20, minutes: 10 },
  message: { max: 60, minutes: 10 },
  conversation: { max: 20, minutes: 60 },
  commission: { max: 5, minutes: 60 },
  report: { max: 10, minutes: 60 },
  block: { max: 30, minutes: 60 },
  appeal: { max: 5, minutes: 60 },
  secure: { max: 5, minutes: 60 },
  mature: { max: 10, minutes: 60 },
  follow: { max: 60, minutes: 60 },
  post: { max: 20, minutes: 60 },
  order: { max: 10, minutes: 60 },
  booking: { max: 20, minutes: 60 },
  upload: { max: 60, minutes: 60 },
  verification: { max: 20, minutes: 60 },
  // Copyright notices from people without an account are counted by network address.
  copyright: { max: 5, minutes: 60 },
  // Receipts go to whatever address a stranger types, so only so many a day, in total, to protect the email quota.
  receipt: { max: 30, minutes: 1440 },
} as const;

export type LimitedAction = keyof typeof LIMITS;

/** The message to show when someone is over the limit. */
export const SLOW_DOWN = "You're doing that too often. Wait a few minutes and try again.";

/**
 * Records one try at `action` and says whether it's allowed. A try that's over the limit isn't
 * recorded, so waiting always works. If the check itself fails, the action is allowed: a
 * database hiccup shouldn't stop people using the site.
 */
export async function allow(userId: string, action: LimitedAction): Promise<boolean> {
  const { max, minutes } = LIMITS[action];
  try {
    const [row] = (await db()`
      with recent as (
        select count(*)::int as n from rate_hits
        where user_id = ${userId} and action = ${action} and at > now() - make_interval(mins => ${minutes})
      ), hit as (
        insert into rate_hits (user_id, action) select ${userId}, ${action} where (select n from recent) < ${max}
      )
      select (select n from recent) < ${max} as ok`) as { ok: boolean }[];
    return row?.ok ?? true;
  } catch {
    return true;
  }
}

/** Deletes old rows. The longest window is an hour, so anything older than a day is never read. */
export async function pruneRateHits() {
  await db()`delete from rate_hits where at < now() - interval '1 day'`;
}
