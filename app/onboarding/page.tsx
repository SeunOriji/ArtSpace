import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentRole } from "@/lib/auth";
import { HOME_BY_ROLE } from "@/lib/roles";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Finish setting up" };

export default async function OnboardingPage() {
  const { signedIn, role } = await getCurrentRole();
  if (!signedIn) redirect("/sign-in");
  if (role) redirect(HOME_BY_ROLE[role]);

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" aria-label="ArtSpace home">
            <span className="font-heading text-2xl font-extrabold text-foreground">
              Art<span className="text-accent">Space</span>
            </span>
          </Link>
          <h1 className="mt-6 font-heading text-2xl font-bold text-foreground">One last step</h1>
          <p className="mt-2 text-sm text-foreground-muted">Tell us how you&apos;ll use ArtSpace.</p>
        </div>
        <OnboardingForm />
      </div>
    </main>
  );
}
