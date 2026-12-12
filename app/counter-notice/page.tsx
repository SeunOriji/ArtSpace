import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { CounterNoticeForm } from "@/components/appeal/counter-notice-form";
import { counterableDecisions } from "@/lib/counter-notice";

export const metadata: Metadata = { title: "Send a counter-notice", robots: { index: false } };

export default async function CounterNoticePage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in?redirect_url=%2Fcounter-notice");
  const decisions = (await counterableDecisions(userId)).filter((d) => !d.sent);

  return (
    <>
      <Navbar />
      <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-16 sm:px-6 sm:py-20">
        <h1 className="font-heading text-3xl font-extrabold text-foreground sm:text-4xl">Send a counter-notice</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-foreground-muted">
          If we removed your work after a copyright notice and you believe that was a mistake, you can send a counter-notice within 14 days. We pass it
          to the person who sent the notice. If they don&apos;t tell us within 14 days that they&apos;ve started court proceedings, we put your work back and
          the notice stops counting against you. This follows Section 12.8 of our{" "}
          <Link href="/terms" className="text-accent hover:text-accent-hover">
            Terms
          </Link>
          . Sending one you know is false can make you liable for the losses it causes.
        </p>
        <CounterNoticeForm decisions={decisions} />
      </main>
      <Footer />
    </>
  );
}
