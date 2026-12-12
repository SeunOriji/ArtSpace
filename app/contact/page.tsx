import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = {
  title: "Contact",
  description: "How to reach ArtSpace about an order, your account, safety, privacy or legal matters.",
};

/** The same addresses the Terms of Service and Privacy Policy give. */
const contacts = [
  { topic: "Safety, fraud or a fake listing", email: "safety@artspace.example" },
  { topic: "A security problem", email: "security@artspace.example" },
  { topic: "Your personal data", email: "dpo@artspace.example" },
  { topic: "Copyright (or use the form below)", email: "copyright@artspace.example" },
  { topic: "Appealing a decision (or use the form at /appeal once signed in)", email: "appeals@artspace.example" },
  { topic: "Legal notices", email: "legal@artspace.example" },
];

export default function ContactPage() {
  return (
    <>
      <Navbar />
      <main className="px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-3xl">
          <h1 className="font-heading text-display-lg font-extrabold text-foreground">Contact us</h1>
          <p className="mt-4 text-lg leading-relaxed text-foreground-muted">
            For help with an order, a payment or a commission, message ArtSpace Support from your inbox. Replies
            usually come within a working day.
          </p>
          <Link
            href="/collector/messages?with=ArtSpace%20Support"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            <MessageCircle size={16} />
            Message support
          </Link>

          <h2 className="mt-16 font-heading text-xl font-bold text-foreground">Other questions</h2>
          <dl className="mt-5 divide-y divide-border border-y border-border">
            {contacts.map((c) => (
              <div key={c.email} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between">
                <dt className="text-foreground-muted">{c.topic}</dt>
                <dd>
                  <a href={`mailto:${c.email}`} className="font-semibold text-accent hover:text-accent-hover">
                    {c.email}
                  </a>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-foreground-muted">
            Is your work on ArtSpace without your permission? You don&apos;t need an account.{" "}
            <Link href="/copyright" className="font-semibold text-accent hover:text-accent-hover">
              Send a copyright notice
            </Link>
            .
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
