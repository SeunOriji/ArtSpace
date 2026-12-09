import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export default function ProfileNotFound() {
  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-heading text-2xl font-extrabold text-foreground">No one has that username</h1>
        <p className="mt-2 text-sm text-foreground-muted">
          The person may have changed their username. Check the link, or look for them on Discover.
        </p>
        <Link
          href="/discover"
          className="mt-6 inline-block rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
        >
          Go to Discover
        </Link>
      </main>
      <Footer />
    </>
  );
}
