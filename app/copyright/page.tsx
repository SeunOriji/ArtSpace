import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { CopyrightForm } from "@/components/report/copyright-form";

export const metadata: Metadata = {
  title: "Report copyright infringement",
  description: "Tell ArtSpace that your work is being used without your permission.",
};

export default function CopyrightPage() {
  return (
    <>
      <Navbar />
      <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-16 sm:px-6 sm:py-20">
        <h1 className="font-heading text-3xl font-extrabold text-foreground sm:text-4xl">Report copyright infringement</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-foreground-muted">
          If your work is on ArtSpace without your permission, tell us here. You don&apos;t need an account. When a notice
          is complete, we remove or disable access to the content within 48 hours and tell the person who posted it. They
          can send a counter-notice. This follows Section 12 of our{" "}
          <Link href="/terms#12-content-intellectual-property-and-licences" className="text-accent hover:text-accent-hover">
            Terms
          </Link>
          .
        </p>
        <p className="mt-3 text-sm text-foreground-subtle">
          Sending a notice you know is false can make you liable for the losses it causes.
        </p>
        <CopyrightForm />
      </main>
      <Footer />
    </>
  );
}
