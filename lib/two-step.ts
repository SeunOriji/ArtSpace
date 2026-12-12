import "server-only";
import { currentUser } from "@clerk/nextjs/server";

/**
 * Whether the signed-in person must set up 2-step sign-in before they can use the artist and staff areas
 * (Terms 6.1, 6.2). It's off until REQUIRE_2FA=true is set in Vercel. Turn 2-step sign-in on in the Clerk
 * dashboard first (Configure, then Multi-factor), or people would be asked for something they can't set up.
 */
export async function twoStepRequired(): Promise<boolean> {
  if (process.env.REQUIRE_2FA !== "true") return false;
  const user = await currentUser();
  return !!user && !user.twoFactorEnabled;
}
