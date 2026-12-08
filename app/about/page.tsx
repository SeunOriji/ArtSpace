import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = {
  title: "About",
  description: "Why ArtSpace exists and how it protects African artists and the people who collect their work.",
};

const problems = [
  {
    title: "Collectors can't tell what's real",
    body: "Copies and prints get sold as originals. ArtSpace verifies every artist and asks for a Proof-of-Craft video before a work can be sold as an original.",
  },
  {
    title: "Paying a stranger is a risk",
    body: "Buyers worry the work won't arrive; artists worry they won't be paid. Every sale and commission goes through escrow, released only when the buyer confirms delivery.",
  },
  {
    title: "Great work stays local",
    body: "Most artists sell to whoever walks into the studio. ArtSpace puts them in front of collectors across the continent and the diaspora, priced in naira first.",
  },
];

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main className="px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-3xl">
          <h1 className="font-heading text-display-lg font-extrabold text-foreground text-balance">
            A marketplace built on trust between artist and collector.
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-foreground-muted">
            ArtSpace is where African artists show their practice, sell original work and take commissions, and
            where collectors buy knowing exactly who made what they&apos;re paying for.
          </p>

          <h2 className="mt-16 font-heading text-display-md font-bold text-foreground">What we fix</h2>
          <div className="mt-8 flex flex-col divide-y divide-border border-y border-border">
            {problems.map((p) => (
              <div key={p.title} className="py-6">
                <h3 className="font-heading text-lg font-bold text-foreground">{p.title}</h3>
                <p className="mt-2 leading-relaxed text-foreground-muted">{p.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-14 flex flex-wrap gap-3">
            <Link
              href="/artists"
              className="rounded-full bg-accent px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
            >
              How it works for artists
            </Link>
            <Link
              href="/marketplace"
              className="rounded-full border border-border px-7 py-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised"
            >
              Browse the marketplace
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
