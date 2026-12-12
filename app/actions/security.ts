"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";

/**
 * "Secure my account" (Terms 6.6). Signs the person out of every device at once, so anyone else using
 * their account is cut off. They sign back in, then change their password and turn on 2-step sign-in.
 */
export async function secureMyAccount(): Promise<{ ok: true; signedOut: number } | { ok: false; error: string }> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  if (!(await allow(userId, "secure"))) return { ok: false, error: SLOW_DOWN };
  try {
    const clerk = await clerkClient();
    const { data } = await clerk.sessions.getSessionList({ userId, status: "active", limit: 100 });
    await Promise.all(data.map((s) => clerk.sessions.revokeSession(s.id)));
    return { ok: true, signedOut: data.length };
  } catch (err) {
    console.error("[security] could not revoke sessions", err);
    return { ok: false, error: "Couldn't sign you out everywhere. Change your password now, and write to the security address on the Contact page." };
  }
}
