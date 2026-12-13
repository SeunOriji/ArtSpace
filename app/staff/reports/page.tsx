import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentStaff } from "@/lib/staff";
import { describeStep, type ReportCategory, type ReportKind } from "@/lib/moderation";
import { ReportCard, type ReportItem } from "@/components/staff/report-card";

export const metadata: Metadata = { title: "Reports" };

type Row = Record<string, unknown>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function StaffReportsPage() {
  const staff = await currentStaff();
  if (!staff) notFound();

  const rows = (await db()`
    select r.id, r.kind, r.target_id, r.category, r.details, r.snapshot, r.status, r.due_at, r.created_at,
           r.decided_at, r.decision_note, r.reporter_contact, r.reporter_id, r.target_user_id,
           rp.username as reporter_username, coalesce(nullif(rp.display_name, ''), rp.username) as reporter_name,
           tp.username as target_username, coalesce(nullif(tp.display_name, ''), tp.username) as target_name,
           account_state(r.target_user_id) as target_state,
           (select count(distinct m.report_id)::int from moderation_actions m where m.user_id = r.target_user_id
              and case when r.category = 'unmarked_mature' then m.category = 'unmarked_mature'
                       else m.strike and m.track = case when r.category = 'copyright' then 'copyright' else 'conduct' end end
              and m.created_at > now() - interval '12 months') as prior,
           a.title as work_title, a.image_url as work_image
    from reports r
    left join profiles rp on rp.user_id = r.reporter_id
    left join profiles tp on tp.user_id = r.target_user_id
    left join artworks a on r.kind in ('work', 'copyright') and r.target_id ~ '^[0-9a-f-]{36}$' and a.id::text = r.target_id
    order by (r.status = 'open') desc,
             case when r.status = 'open' then r.due_at end asc,
             r.decided_at desc nulls last
    limit 120`) as Row[];

  const toItem = (r: Row): ReportItem => {
    const kind = r.kind as ReportKind;
    const category = r.category as ReportCategory;
    const canHide = kind === "work" || kind === "comment" || kind === "post" || (kind === "copyright" && UUID.test(r.target_id as string));
    return {
      id: r.id as string,
      kind,
      category,
      status: r.status as ReportItem["status"],
      dueAt: new Date(r.due_at as string).toISOString(),
      createdAt: new Date(r.created_at as string).toISOString(),
      decidedAt: r.decided_at ? new Date(r.decided_at as string).toISOString() : null,
      decisionNote: r.decision_note as string,
      details: r.details as string,
      snapshot: r.snapshot as string,
      reporter: r.reporter_id
        ? { name: r.reporter_name as string, username: r.reporter_username as string }
        : { name: (r.reporter_contact as string) || "Not signed in", username: null },
      target: r.target_user_id ? { name: r.target_name as string, username: r.target_username as string, state: r.target_state as string } : null,
      work: r.work_title ? { title: r.work_title as string, imageUrl: r.work_image as string } : null,
      linkRaw: kind === "copyright" && !UUID.test(r.target_id as string) ? (r.target_id as string) : null,
      prior: Number(r.prior),
      violationPreview: describeStep(category, Number(r.prior), canHide),
      isMine: r.reporter_id === staff.id || r.target_user_id === staff.id,
    };
  };

  const open = rows.filter((r) => r.status === "open").map(toItem);
  const decided = rows.filter((r) => r.status !== "open").map(toItem);

  return (
    <>
      <h1 className="font-heading text-3xl font-extrabold text-foreground">Reports</h1>
      <p className="mt-2 max-w-2xl text-[15px] text-foreground-muted">
        Most urgent first. Confirming a violation hides the content, applies the next step for that person, and sends
        them a written notice. For &ldquo;should be marked Mature&rdquo; reports it marks the content instead of hiding it. The person who reported gets told the outcome.
      </p>

      <h2 className="mt-10 font-heading text-lg font-bold text-foreground">
        Waiting for a decision <span className="text-foreground-subtle">({open.length})</span>
      </h2>
      {open.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-border bg-surface px-5 py-6 text-sm text-foreground-muted">
          No open reports. New ones show up here as people send them.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-5">
          {open.map((r) => (
            <ReportCard key={r.id} report={r} />
          ))}
        </div>
      )}

      {decided.length > 0 && (
        <>
          <h2 className="mt-12 font-heading text-lg font-bold text-foreground">Recently decided</h2>
          <div className="mt-4 flex flex-col gap-3">
            {decided.map((r) => (
              <ReportCard key={r.id} report={r} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
