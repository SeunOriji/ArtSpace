import "server-only";
import { db } from "@/lib/db";
import { staffRole } from "@/lib/staff-role";
import { appealDecided, notifyAfter } from "@/lib/notify";
import { APPEAL_DAYS, CATEGORY_LABEL, type ReportCategory } from "@/lib/moderation";

type Result = { ok: true; warning?: string } | { ok: false; error: string };
type Row = Record<string, unknown>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AppealableDecision {
  reportId: string;
  kind: string;
  category: string;
  categoryLabel: string;
  note: string;
  decidedAt: string;
  appealBy: string;
  appealed: boolean;
}

/** Decisions against this person in the last 14 days, and whether each one has been appealed (Terms 13.8). */
export async function appealableDecisions(userId: string): Promise<AppealableDecision[]> {
  const rows = (await db()`
    select r.id, r.kind, r.category, r.decision_note, r.decided_at, exists (select 1 from appeals a where a.report_id = r.id) as appealed
    from reports r
    where r.target_user_id = ${userId} and r.status = 'actioned' and r.decided_at > now() - make_interval(days => ${APPEAL_DAYS})
    order by r.decided_at desc`) as Row[];
  return rows.map((r) => ({
    reportId: r.id as string,
    kind: r.kind as string,
    category: r.category as string,
    categoryLabel: CATEGORY_LABEL[r.category as ReportCategory] ?? "Other",
    note: r.decision_note as string,
    decidedAt: new Date(r.decided_at as string).toISOString(),
    appealBy: new Date(new Date(r.decided_at as string).getTime() + APPEAL_DAYS * 864e5).toISOString(),
    appealed: r.appealed === true,
  }));
}

/** Files an appeal for one decision. Only the person it was about can appeal, within 14 days, once. */
export async function fileAppeal(userId: string, reportId: string, message: string): Promise<Result> {
  const text = message.trim();
  if (!UUID.test(reportId)) return { ok: false, error: "Choose which decision you're appealing." };
  if (text.length < 10) return { ok: false, error: "Tell us why the decision was wrong, in at least a sentence." };
  if (text.length > 3000) return { ok: false, error: "Keep it under 3,000 characters." };
  const sql = db();
  const [r] = (await sql`
    select id from reports where id = ${reportId} and target_user_id = ${userId} and status = 'actioned'
      and decided_at > now() - make_interval(days => ${APPEAL_DAYS})`) as Row[];
  if (!r) return { ok: false, error: "That decision can't be appealed. It may be older than 14 days." };
  const made = (await sql`
    insert into appeals (user_id, report_id, message) values (${userId}, ${reportId}, ${text})
    on conflict (report_id) do nothing returning id`) as Row[];
  if (!made.length) return { ok: false, error: "That decision has already been appealed. Each decision can be appealed once." };
  return { ok: true };
}

/**
 * Undoes a moderation decision: the strike stops counting, hidden content comes back, standing is recalculated from
 * whatever restrictions are still valid, and a removed account may sign in again. Used when an appeal succeeds and
 * when a counter-notice stands (Terms 12.8, 13.8).
 */
export async function reverseDecision(input: {
  reportId: string;
  userId: string;
  staffId: string;
  note: string;
  kind: string;
  targetId: string;
  category: string;
}): Promise<Result> {
  const sql = db();
  const { reportId, userId, staffId, note, kind, targetId, category } = input;
  const [{ status: before }] = (await sql`select status from profiles where user_id = ${userId}`) as { status: string }[];
  try {
    const writes = [
      sql`update moderation_actions set strike = false where report_id = ${reportId}`,
      sql`insert into moderation_actions (report_id, staff_id, user_id, action, track, strike, category, note)
          values (${reportId}, ${staffId}, ${userId}, 'reinstated', ${category === "copyright" ? "copyright" : "conduct"}, false, ${category}, ${note})`,
      // Standing is whatever restriction is still valid once this one stops counting.
      sql`update profiles set
            status = coalesce((select action from moderation_actions where user_id = ${userId} and strike
                                 and action in ('limited', 'suspended', 'removed') and (action = 'removed' or until > now())
                               order by case action when 'removed' then 3 when 'suspended' then 2 else 1 end desc limit 1), 'active'),
            status_until = (select until from moderation_actions where user_id = ${userId} and strike
                              and action in ('limited', 'suspended', 'removed') and (action = 'removed' or until > now())
                            order by case action when 'removed' then 3 when 'suspended' then 2 else 1 end desc limit 1)
          where user_id = ${userId}`,
    ];
    if (UUID.test(targetId)) {
      if (kind === "work" || kind === "copyright") writes.push(sql`update artworks set hidden_at = null where id = ${targetId}::uuid`);
      else if (kind === "post") writes.push(sql`update posts set hidden_at = null where id = ${targetId}::uuid`);
      else if (kind === "comment") writes.push(sql`update work_comments set hidden_at = null where id = ${targetId}::uuid`);
      else if (kind === "message") writes.push(sql`update messages set hidden_at = null where id = ${targetId}::uuid`);
      if (category === "unmarked_mature" && kind === "work") writes.push(sql`update artworks set mature = false where id = ${targetId}::uuid`);
      if (category === "unmarked_mature" && kind === "post") writes.push(sql`update posts set mature = false where id = ${targetId}::uuid`);
    }
    await sql.transaction(writes);
  } catch (err) {
    console.error("[moderation] could not reverse decision", err);
    return { ok: false, error: "Couldn't reverse that decision. Nothing was changed; try again." };
  }
  const [{ status: after }] = (await sql`select status from profiles where user_id = ${userId}`) as { status: string }[];
  if (before === "removed" && after !== "removed") {
    try {
      const { clerkClient } = await import("@clerk/nextjs/server");
      await (await clerkClient()).users.unbanUser(userId);
    } catch (err) {
      console.error("[moderation] could not unban in Clerk", err);
      return { ok: true, warning: "The account is restored here, but allowing sign-in in Clerk failed. Unban them in the Clerk dashboard." };
    }
  }
  return { ok: true };
}

/**
 * Staff decide an appeal. A reviewer who took part in the original decision, or who is the person appealing, can't decide it.
 * Upholding it reverses the decision: the strike stops counting, hidden content comes back, standing is recalculated from
 * what's left, and a removed account is allowed to sign in again.
 */
export async function decideAppeal(staffId: string, appealId: string, decision: "uphold" | "reject", note: string): Promise<Result> {
  if (!UUID.test(appealId)) return { ok: false, error: "That appeal doesn't exist." };
  const clean = note.trim().slice(0, 1000);
  if (clean.length < 5) return { ok: false, error: "Add a note explaining the decision. The person sees it." };
  if (!(await staffRole(staffId))) return { ok: false, error: "Only ArtSpace staff can decide appeals." };
  const sql = db();

  const [a] = (await sql`
    select a.id, a.user_id, a.report_id, r.kind, r.target_id, r.category, r.decided_by
    from appeals a join reports r on r.id = a.report_id where a.id = ${appealId} and a.status = 'open'`) as Row[];
  if (!a) return { ok: false, error: "This appeal was already decided. Refresh the page." };
  if (a.user_id === staffId) return { ok: false, error: "You can't decide your own appeal. Ask another staff member." };
  if (a.decided_by === staffId)
    return { ok: false, error: "You made the original decision, so another reviewer has to decide this appeal (Terms 13.8)." };

  const claimed = (await sql`
    update appeals set status = ${decision === "uphold" ? "upheld" : "rejected"}, decided_by = ${staffId}, decided_at = now(), decision_note = ${clean}
    where id = ${appealId} and status = 'open' returning id`) as Row[];
  if (!claimed.length) return { ok: false, error: "This appeal was already decided. Refresh the page." };

  let warning = "";
  if (decision === "uphold") {
    const res = await reverseDecision({
      reportId: a.report_id as string,
      userId: a.user_id as string,
      staffId,
      note: clean,
      kind: a.kind as string,
      targetId: a.target_id as string,
      category: a.category as string,
    });
    if (!res.ok) {
      await sql`update appeals set status = 'open', decided_by = null, decided_at = null, decision_note = '' where id = ${appealId}`;
      return res;
    }
    warning = res.warning ?? "";
  }

  notifyAfter(() => appealDecided(appealId));
  return warning ? { ok: true, warning } : { ok: true };
}
