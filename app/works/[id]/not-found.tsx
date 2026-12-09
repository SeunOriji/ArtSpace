import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export default function WorkNotFound() {
  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-heading text-2xl font-extrabold text-foreground">This work isn&apos;t available</h1>
        <p className="mt-2 text-sm text-foreground-muted">The artist may have removed it. Browse the marketplace for more work.</p>
        <Link
          href="/collector/marketplace"
          className="mt-6 inline-block rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
        >
          Go to the marketplace
        </Link>
      </main>
      <Footer />
    </>
  );
}
