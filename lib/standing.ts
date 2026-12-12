import "server-only";
import { db } from "@/lib/db";

export interface Standing {
  state: "active" | "limited" | "suspended" | "removed";
  /** When a limit or suspension ends. Null for active and removed accounts. */
  until: string | null;
  /** What the reviewer wrote when they decided. */
  note: string;
}

type Row = Record<string, unknown>;

/** The account's standing now, and why. An expired limit or suspension counts as active. */
export async function getStanding(userId: string): Promise<Standing> {
  const [r] = (await db()`select account_state(user_id) as state, status_until from profiles where user_id = ${userId}`) as Row[];
  const state = ((r?.state as string) ?? "active") as Standing["state"];
  if (state === "active") return { state, until: null, note: "" };
  const [a] = (await db()`
    select note from moderation_actions where user_id = ${userId} and action in ('limited', 'suspended', 'removed')
    order by created_at desc limit 1`) as Row[];
  return {
    state,
    until: state === "removed" || !r?.status_until ? null : new Date(r.status_until as string).toISOString(),
    note: (a?.note as string) ?? "",
  };
}

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/**
 * A plain explanation when this account can't do something right now, or null when it can.
 * "talk" is commenting and messaging; "make" is everything else that adds something (posting, listing, selling, booking, following).
 * The database refuses these too; this is so the person is told why instead of seeing a generic error.
 */
export async function standingError(userId: string, need: "talk" | "make"): Promise<string | null> {
  const s = await getStanding(userId);
  if (s.state === "active") return null;
  if (s.state === "removed") return "This account has been removed.";
  if (s.state === "limited" && need === "make") return null;
  const until = s.until ? ` until ${longDate(s.until)}` : "";
  return s.state === "limited"
    ? `Your account can't comment or message${until}.`
    : `Your account is suspended${until}, so you can't do that right now.`;
}
