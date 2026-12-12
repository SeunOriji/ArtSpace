import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { currentStaff, getStaffCounts } from "@/lib/staff";
import { notFound } from "next/navigation";
import { CATEGORY_LABEL, dueLabel, type ReportCategory } from "@/lib/moderation";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Overview" };

type Row = Record<string, unknown>;

export default async function StaffHome() {
  if (!(await currentStaff())) notFound();
  const counts = await getStaffCounts();
  const next = (await db()`
    select id, category, kind, due_at from reports where status = 'open' order by due_at limit 5`) as Row[];

  const cards = [
    { label: "Open reports", value: counts.reports, href: "/staff/reports" },
    { label: "Past their deadline", value: counts.overdue, href: "/staff/reports", alert: counts.overdue > 0 },
    { label: "Verification requests", value: counts.verification, href: "/staff/verification" },
    { label: "Appeals", value: counts.appeals, href: "/staff/appeals" },
  ];

  return (
    <>
      <h1 className="font-heading text-3xl font-extrabold text-foreground">Overview</h1>
      <p className="mt-2 max-w-2xl text-[15px] text-foreground-muted">
        What needs a decision. The terms promise a first response within 12 hours for threats, doxxing, intimate
        images, sexual coercion, stalking and child safety, 48 hours for copyright notices and 72 hours for the rest.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-accent/50"
          >
            <p className={cn("font-heading text-3xl font-extrabold", c.alert ? "text-red-400" : "text-foreground")}>{c.value}</p>
            <p className="mt-1 text-sm text-foreground-muted">{c.label}</p>
          </Link>
        ))}
      </div>

      <h2 className="mt-10 font-heading text-lg font-bold text-foreground">Next due</h2>
      {next.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-border bg-surface px-5 py-6 text-sm text-foreground-muted">
          No open reports. New ones show up here as people send them.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
          {next.map((r) => {
            const due = dueLabel(new Date(r.due_at as string));
            return (
              <li key={r.id as string}>
                <Link href="/staff/reports" className="flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-surface-raised">
                  <span className="text-foreground">{CATEGORY_LABEL[r.category as ReportCategory]}</span>
                  <span className={cn("font-medium", due.overdue ? "text-red-400" : "text-foreground-muted")}>{due.text}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
