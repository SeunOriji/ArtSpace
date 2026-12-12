import "server-only";
import { db } from "@/lib/db";

/**
 * ArtSpace staff. The owner is whoever is listed in `STAFF_USER_IDS` (comma-separated Clerk user ids)
 * or has the "admin" role in the database. Owners can add and remove moderators at /staff/team.
 * Moderators are people the owner added there; they handle reports and verification.
 */
export type StaffRole = "owner" | "moderator";

const ownerIds = () =>
  (process.env.STAFF_USER_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

/** Someone's staff role, or null if they aren't staff. */
export async function staffRole(userId: string | null | undefined): Promise<StaffRole | null> {
  if (!userId) return null;
  if (ownerIds().includes(userId)) return "owner";
  const [profile] = (await db()`select role from profiles where user_id = ${userId}`) as { role: string }[];
  if (profile?.role === "admin") return "owner";
  // A moderator whose own account is restricted or removed has no staff powers either.
  const [row] = (await db()`select role from staff where user_id = ${userId} and account_state(user_id) = 'active'`) as { role: string }[];
  return row ? "moderator" : null;
}

export async function isStaff(userId: string | null | undefined): Promise<boolean> {
  return (await staffRole(userId)) !== null;
}

