import "server-only";
import { auth } from "@clerk/nextjs/server";
import { getProfileById } from "@/lib/profiles";

/**
 * ArtSpace staff: the Clerk user ids listed in `STAFF_USER_IDS` (comma-separated), plus anyone
 * whose profile role is "admin". Staff review verification requests at /staff/verification.
 */
export async function isStaff(userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  const listed = (process.env.STAFF_USER_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (listed.includes(userId)) return true;
  return (await getProfileById(userId))?.role === "admin";
}

/** The signed-in staff member's id, or null for everyone else. */
export async function currentStaffId(): Promise<string | null> {
  const { userId } = await auth();
  return (await isStaff(userId)) ? userId : null;
}
