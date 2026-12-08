"use server";

import { redirect } from "next/navigation";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { MIN_AGE, TERMS_VERSION, ageOn } from "@/lib/legal";
import { HOME_BY_ROLE, isSelfServeRole, type PublicUserMetadata } from "@/lib/roles";

export type OnboardingState = { error: string | null };

/**
 * Sets the account type once. Everything is checked here on the server: the form's
 * own checks are only for convenience, since anyone can send their own request.
 */
export async function completeOnboarding(_prev: OnboardingState, form: FormData): Promise<OnboardingState> {
  const { userId } = await auth();
  if (!userId) return { error: "Your session has ended. Sign in again." };

  const role = form.get("role");
  const dob = String(form.get("dob") ?? "");
  const acceptedTerms = form.get("terms") === "on";

  if (!isSelfServeRole(role)) return { error: "Choose whether you're joining as an artist or a collector." };
  const age = ageOn(dob, new Date());
  if (Number.isNaN(age) || age > 120) return { error: "Enter your date of birth." };
  if (age < MIN_AGE) return { error: `You must be ${MIN_AGE} or older to use ArtSpace.` };
  if (!acceptedTerms) return { error: "Accept the Terms and Privacy Policy to continue." };

  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  const existing = user.publicMetadata as PublicUserMetadata;
  // The account type can't be changed by resubmitting this form.
  if (existing.role) redirect(HOME_BY_ROLE[existing.role]);

  const publicMetadata: PublicUserMetadata = {
    role,
    plan: "free",
    termsVersion: TERMS_VERSION,
    termsAcceptedAt: new Date().toISOString(),
  };
  await client.users.updateUserMetadata(userId, {
    publicMetadata: { ...publicMetadata },
    // Date of birth is kept private: only the server can read it.
    privateMetadata: { dateOfBirth: dob },
  });

  redirect(HOME_BY_ROLE[role]);
}
