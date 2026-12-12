import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentStaff } from "@/lib/staff";
import { AppealCard, EmailAppealForm, type AppealItem } from "@/components/staff/appeal-card";
import { CATEGORY_LABEL, type ReportCategory } from "@/lib/moderation";
import { CounterNoticeRow } from "@/components/staff/appeal-card";

export const metadata: Metadata = { title: "Appeals" };
type Row = Record<string, unknown>;

export default async function StaffAppealsPage() {
  const staff = await currentStaff();
  if (!staff) notFound();

  const rows = (await db()`
    select a.id, a.status, a.message, a.created_at, a.decided_at, a.decision_note, a.user_id, r.decided_by,
           r.kind, r.category, r.decision_note as original_note, r.decided_at as original_at,
           p.username, coalesce(nullif(p.display_name, ''), p.username) as name, account_state(a.user_id) as state
    from appeals a join reports r on r.id = a.report_id join profiles p on p.user_id = a.user_id
    order by (a.status = 'open') desc, a.created_at desc limit 60`) as Row[];

  const items: AppealItem[] = rows.map((r) => ({
    id: r.id as string,
    status: r.status as AppealItem["status"],
    message: r.message as string,
    createdAt: new Date(r.created_at as string).toISOString(),
    decidedAt: r.decided_at ? new Date(r.decided_at as string).toISOString() : null,
    decisionNote: r.decision_note as string,
    person: { name: r.name as string, username: r.username as string, state: r.state as string },
    original: {
      kind: r.kind as string,
      categoryLabel: CATEGORY_LABEL[r.category as ReportCategory] ?? "Other",
      note: r.original_note as string,
      decidedAt: new Date(r.original_at as string).toISOString(),
    },
    mine: r.user_id === staff.id,
    iDecidedOriginal: r.decided_by === staff.id,
  }));
  const counters = (await db()`
    select c.id, c.full_name, c.email, c.statement, c.restore_after = 'infinity' as unsent, case when c.restore_after = 'infinity' then null else c.restore_after end as restore_at,
           c.address, r.reporter_contact, p.username
    from counter_notices c join profiles p on p.user_id = c.user_id join reports r on r.id = c.report_id
    where c.status = 'waiting' order by c.restore_after limit 40`) as Row[];
  const open = items.filter((i) => i.status === "open");
  const done = items.filter((i) => i.status !== "open");

  return (
    <>
      <h1 className="font-heading text-3xl font-extrabold text-foreground">Appeals</h1>
      <p className="mt-2 max-w-2xl text-[15px] text-foreground-muted">
        A reviewer who took part in the original decision can&apos;t decide the appeal. Upholding one reverses the decision, brings back anything hidden, and
        lets a removed person sign in again. Replies are due within 10 business days.
      </p>
      <h2 className="mt-8 font-heading text-lg font-bold text-foreground">
        Waiting for a decision <span className="text-foreground-subtle">({open.length})</span>
      </h2>
      <div className="mt-3 flex flex-col gap-4">
        {open.length === 0 ? <p className="text-sm text-foreground-muted">No appeals waiting.</p> : open.map((i) => <AppealCard key={i.id} appeal={i} />)}
      </div>
      <h2 className="mt-10 font-heading text-lg font-bold text-foreground">
        Counter-notices waiting <span className="text-foreground-subtle">({counters.length})</span>
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-foreground-muted">
        The work comes back 14 days after the person who sent the copyright notice was told, unless they tell us they&apos;ve started court proceedings. If they do, record it here. If email is off, we can&apos;t tell them automatically: forward it by hand, then start the clock.
      </p>
      <div className="mt-3 flex flex-col gap-3">
        {counters.length === 0 ? (
          <p className="text-sm text-foreground-muted">None waiting.</p>
        ) : (
          counters.map((c) => (
            <CounterNoticeRow
              key={c.id as string}
              id={c.id as string}
              username={c.username as string}
              name={c.full_name as string}
              email={c.email as string}
              statement={c.statement as string}
              address={c.address as string}
              claimant={String(c.reporter_contact ?? "")}
              restoreAfter={c.restore_at ? new Date(c.restore_at as string).toISOString() : null}
            />
          ))
        )}
      </div>
      <h2 className="mt-10 font-heading text-lg font-bold text-foreground">Record an appeal sent by email</h2>
      <p className="mt-1 text-sm text-foreground-muted">For someone whose account was removed and who can&apos;t sign in. It&apos;s filed against their latest decision.</p>
      <EmailAppealForm />
      {done.length > 0 && (
        <>
          <h2 className="mt-10 font-heading text-lg font-bold text-foreground">Decided</h2>
          <div className="mt-3 flex flex-col gap-3">
            {done.map((i) => (
              <AppealCard key={i.id} appeal={i} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
