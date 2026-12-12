import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { AppealForm } from "@/components/appeal/appeal-form";
import { appealableDecisions } from "@/lib/appeals";
import { APPEAL_DAYS } from "@/lib/moderation";

export const metadata: Metadata = { title: "Appeal a decision", robots: { index: false } };

export default async function AppealPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in?redirect_url=%2Fappeal");
  const decisions = await appealableDecisions(userId);

  return (
    <>
      <Navbar />
      <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-16 sm:px-6 sm:py-20">
        <h1 className="font-heading text-3xl font-extrabold text-foreground sm:text-4xl">Appeal a decision</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-foreground-muted">
          If you think we got a decision about your account wrong, tell us why. You have {APPEAL_DAYS} days from our notice, and each decision can be
          appealed once. A different reviewer will read it and reply within 10 business days. While they do, the decision stays in force. This follows
          Section 13.8 of our{" "}
          <Link href="/terms" className="text-accent hover:text-accent-hover">
            Terms
          </Link>
          .
        </p>
        <AppealForm decisions={decisions} />
        <p className="mt-10 text-sm text-foreground-subtle">
          If your account was removed and you can&apos;t sign in, write to the appeals address on the{" "}
          <Link href="/contact" className="text-accent hover:text-accent-hover">
            Contact page
          </Link>
          .
        </p>
      </main>
      <Footer />
    </>
  );
}
