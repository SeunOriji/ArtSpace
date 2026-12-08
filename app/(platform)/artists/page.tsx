import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, CalendarDays, LayoutGrid, ShieldCheck, Video, Wallet } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { CTABanner } from "@/components/sections/cta-banner";

export const metadata: Metadata = {
  title: "For Artists",
  description: "Sell originals, take commissions and get paid safely: how ArtSpace works for African artists.",
};

const steps = [
  {
    title: "Apply and get verified",
    body: "Sign up, confirm your identity and studio. Most artists are verified within 72 hours.",
  },
  {
    title: "Build your portfolio",
    body: "Upload your work with process shots and the story behind each piece. Collectors follow you, not just a listing.",
  },
  {
    title: "Record a Proof-of-Craft video",
    body: "A short clip of you making the work, face and hands visible. It's what lets a work be sold as a verified original.",
  },
  {
    title: "Sell and take commissions",
    body: "List works for sale, release limited drops, and quote on commission requests from collectors.",
  },
  {
    title: "Get paid",
    body: "Buyers pay into escrow. The money is released to your Paystack or Stripe account once they confirm delivery.",
  },
];

const tools = [
  { icon: LayoutGrid, title: "Portfolio", body: "A public page for your practice: works, process reels, exhibitions." },
  { icon: Video, title: "Proof-of-Craft", body: "Process videos that prove authorship and double as content for your followers." },
  { icon: ShieldCheck, title: "Escrow", body: "You ship knowing the money is held. Buyers buy knowing they're protected." },
  { icon: CalendarDays, title: "Events", body: "Promote openings and workshops, sell tickets, and reach collectors nearby." },
];

const commissionStages = [
  { title: "Deposit", body: "The collector accepts your quote and pays the deposit you set (20–50%) into escrow." },
  { title: "Sketch approval", body: "You share a sketch. They approve it or ask for the revisions your quote includes." },
  { title: "Work in progress", body: "You make the piece and post progress updates in the commission thread." },
  { title: "Delivery and payout", body: "They approve the finished work and the rest of the payment is released to you." },
];

export default function ArtistsPage() {
  return (
    <>
      <Navbar />
      <main>
        <section className="px-4 pb-16 pt-16 sm:px-6 lg:px-8 lg:pt-24">
          <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-end">
            <div>
              <h1 className="max-w-2xl font-heading text-display-lg font-extrabold text-foreground text-balance">
                Sell your originals to collectors who know they&apos;re real.
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-foreground-muted">
                ArtSpace verifies every artist and every work it sells, holds payments in escrow, and gives you the
                tools to run your practice: portfolio, sales, commissions and events.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/sign-up?role=artist"
                  className="rounded-full bg-accent px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
                >
                  Apply as an artist
                </Link>
                <Link
                  href="/pricing"
                  className="rounded-full border border-border px-7 py-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised"
                >
                  See pricing
                </Link>
              </div>
            </div>
            <ul className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2">
              {tools.map(({ icon: Icon, title, body }) => (
                <li key={title} className="bg-surface p-5">
                  <Icon size={18} className="text-gold" />
                  <p className="mt-3 font-heading text-base font-bold text-foreground">{title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-foreground-muted">{body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="how-it-works" className="border-y border-border bg-surface px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <h2 id="how-it-works" className="font-heading text-display-md font-bold text-foreground">
              From sign-up to first sale
            </h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-5 md:gap-5">
              {steps.map((step, i) => (
                <li key={step.title} className="md:border-t md:border-border md:pt-5">
                  <span className="font-heading text-sm font-extrabold text-accent">Step {i + 1}</span>
                  <p className="mt-2 font-heading text-base font-bold text-foreground">{step.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground-muted">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="commissions" aria-labelledby="commissions-heading" className="scroll-mt-24 px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <h2 id="commissions-heading" className="font-heading text-display-md font-bold text-foreground">
                How commissions work
              </h2>
              <p className="mt-4 max-w-md leading-relaxed text-foreground-muted">
                Collectors send you a brief and a budget. You reply with a quote: price, deposit, delivery date and
                how many revisions are included. Nothing is charged until they accept.
              </p>
              <p className="mt-4 flex items-center gap-2 text-sm text-foreground-muted">
                <Wallet size={16} className="flex-shrink-0 text-gold" />
                Each stage is paid from escrow, so you never start work unpaid.
              </p>
            </div>
            <ol className="flex flex-col gap-3">
              {commissionStages.map((stage, i) => (
                <li key={stage.title} className="flex gap-4 rounded-2xl border border-border bg-surface p-5">
                  <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-accent font-heading text-sm font-extrabold text-accent">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-heading text-base font-bold text-foreground">{stage.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-foreground-muted">{stage.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="px-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl items-start gap-3 rounded-2xl border border-gold/30 bg-gold/5 p-5">
            <BadgeCheck size={20} className="mt-0.5 flex-shrink-0 text-gold" />
            <p className="text-sm leading-relaxed text-foreground-muted">
              <span className="font-semibold text-foreground">Fees: </span>
              10% on marketplace sales on the Free plan, 5% on Studio and 3% on Gallery. Ticketed events carry a 6%
              fee. There are no listing fees.
            </p>
          </div>
        </section>

        <CTABanner />
      </main>
      <Footer />
    </>
  );
}
