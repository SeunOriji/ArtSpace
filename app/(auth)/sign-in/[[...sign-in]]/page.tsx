import type { Metadata } from "next";
import Link from "next/link";
import { SignIn } from "@clerk/nextjs";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-4 py-12">
      <Link href="/" aria-label="ArtSpace home">
        <span className="font-heading text-2xl font-extrabold text-foreground">
          Art<span className="text-accent">Space</span>
        </span>
      </Link>
      {/* After sign-in, /onboarding sends people to their own area (or finishes setup first). */}
      <SignIn fallbackRedirectUrl="/onboarding" signUpUrl="/sign-up" />
    </main>
  );
}
