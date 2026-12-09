import "server-only";
import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { HOME_BY_ROLE, isRole, type PublicUserMetadata, type Role } from "@/lib/roles";

/** The signed-in user's role, or null when signed out or not onboarded yet. */
export async function getCurrentRole(): Promise<{ signedIn: boolean; role: Role | null }> {
  const user = await currentUser();
  if (!user) return { signedIn: false, role: null };
  const role = (user.publicMetadata as PublicUserMetadata).role;
  return { signedIn: true, role: isRole(role) ? role : null };
}

/** Sends signed-out visitors to sign in, then back to `returnTo`. Returns the user id. */
export async function requireSignIn(returnTo: string): Promise<string> {
  const { userId } = await auth();
  if (!userId) redirect(`/sign-in?redirect_url=${encodeURIComponent(returnTo)}`);
  return userId;
}

/**
 * Keeps each area for its own role, on the server, before anything renders.
 * The artist dashboard needs an account; the collector area can be browsed
 * signed out (its personal pages call requireSignIn themselves). Signed-in users
 * without a role finish onboarding first, and users of the other role are sent
 * to their own area.
 */
export async function enforceArea(area: "artist" | "collector") {
  if (area === "artist") await requireSignIn("/dashboard");
  const { signedIn, role } = await getCurrentRole();
  if (!signedIn) return;
  if (!role) redirect("/onboarding");
  if (role !== area && role !== "admin") redirect(HOME_BY_ROLE[role]);
}
