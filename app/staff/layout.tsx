import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSignIn } from "@/lib/auth";
import { currentStaff, getStaffCounts } from "@/lib/staff";
import { StaffNav } from "@/components/staff/staff-nav";
import { twoStepRequired } from "@/lib/two-step";
import { TwoStepRequired } from "@/components/security/two-step-required";

export const metadata: Metadata = { title: { default: "Staff", template: "%s | ArtSpace staff" }, robots: { index: false } };

/**
 * The staff area. Everyone who isn't staff gets the same 404 as a page that doesn't exist. Each page
 * and action checks again, because a layout is not what protects the data.
 */
export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  await requireSignIn("/staff");
  const staff = await currentStaff();
  if (!staff) notFound();
  if (await twoStepRequired()) return <TwoStepRequired />;
  const counts = await getStaffCounts();

  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-5">
        <Link href="/staff" className="font-heading text-xl font-extrabold text-foreground">
          Art<span className="text-accent">Space</span> <span className="font-semibold text-foreground-muted">staff</span>
        </Link>
        <Link href="/" className="text-sm font-medium text-foreground-muted hover:text-foreground">
          Back to the site
        </Link>
      </header>
      <div className="mx-auto flex max-w-[1100px] flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:gap-10 lg:py-10">
        <aside className="lg:w-[200px] lg:shrink-0">
          <StaffNav isOwner={staff.role === "owner"} counts={counts} />
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
