import "server-only";
import { db } from "@/lib/db";
import { staffRole } from "@/lib/staff-role";
import { accountActioned, notifyAfter, ordersCancelledForRemoval, reportDecided } from "@/lib/notify";
import { COPYRIGHT_STRIKES_TO_REMOVE, conductStep, type AccountAction, type ReportCategory } from "@/lib/moderation";

/** `warning` means it worked but something needs a follow-up by hand. */
type Result = { ok: true; warning?: string } | { ok: false; error: string };
type Row = Record<string, unknown>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RANK: Record<string, number> = { active: 0, limited: 1, suspended: 2, removed: 3 };

/**
 * Applies a staff member's decision on a report. The caller has already checked that `staffId` is staff.
 * Staff decide a report. "dismiss" closes it. "violation" hides the content and applies the next step
 * under Terms 13.4 (or 12.9 for copyright), counting strikes in the last 12 months. "zero_tolerance"
 * removes the account at once (13.3). The person gets a written notice and the reporter hears the outcome.
 */
export async function applyDecision(
  staffId: string,
  reportId: string,
  decision: "dismiss" | "violation" | "zero_tolerance",
  note: string
): Promise<Result> {
  const staff = { id: staffId };
  if (!UUID.test(reportId)) return { ok: false, error: "That report doesn't exist." };
  const clean = note.trim().slice(0, 1000);
  const sql = db();

  const [r] = (await sql`select * from reports where id = ${reportId} and status = 'open'`) as Row[];
  if (!r) return { ok: false, error: "This report was already handled. Refresh the page." };
  if (r.target_user_id === staff.id || r.reporter_id === staff.id)
    return { ok: false, error: "You can't decide a report that's about you or from you. Ask another staff member." };

  if (decision === "dismiss") {
    const done = (await sql`
      update reports set status = 'dismissed', decided_by = ${staff.id}, decided_at = now(), decision_note = ${clean}
      where id = ${reportId} and status = 'open' returning id`) as Row[];
    if (!done.length) return { ok: false, error: "This report was already handled. Refresh the page." };
    notifyAfter(() => reportDecided(reportId));
    return { ok: true };
  }

  if (clean.length < 5) return { ok: false, error: "Add a note saying what rule was broken. The person sees it." };
  const category = r.category as ReportCategory;
  const kind = r.kind as string;
  const targetUser = (r.target_user_id as string | null) ?? null;
  if (decision === "zero_tolerance" && !targetUser) return { ok: false, error: "There's no account to remove." };
  if (targetUser && (await staffRole(targetUser)) === "owner")
    return { ok: false, error: "An owner can't be restricted from here." };

  // Work out the step before changing anything.
  const track = category === "copyright" ? "copyright" : "conduct";
  // "Should be marked Mature" (Terms 5.3): mark it, warn the first time, and treat repeats as violations (13.4).
  const mature = category === "unmarked_mature";
  if (mature && decision === "zero_tolerance") return { ok: false, error: "Marking Mature Content isn't a zero-tolerance matter." };
  if (mature && kind !== "work" && kind !== "post") return { ok: false, error: "Only a work or a post can be marked Mature." };
  let priorMarks = 0;
  let step: { action: AccountAction | null; days: number | null } = { action: null, days: null };
  if (targetUser) {
    const [{ n }] = (await sql`
      select count(*)::int as n from moderation_actions
      where user_id = ${targetUser} and track = ${track} and strike and created_at > now() - interval '12 months'`) as { n: number }[];
    if (mature) {
      [{ n: priorMarks }] = (await sql`
        select count(distinct report_id)::int as n from moderation_actions
        where user_id = ${targetUser} and category = 'unmarked_mature' and created_at > now() - interval '12 months'`) as { n: number }[];
    }
    if (decision === "zero_tolerance") step = { action: "removed", days: null };
    else if (mature && priorMarks === 0) step = { action: null, days: null };
    else if (track === "conduct") step = conductStep(n);
    else if (n + 1 >= COPYRIGHT_STRIKES_TO_REMOVE) step = { action: "removed", days: null };
  }
  const [{ state }] = targetUser
    ? ((await sql`select account_state(${targetUser}) as state`) as { state: string }[])
    : [{ state: "active" }];
  // Never lower someone's standing, for example a 7-day limit on an account that is already suspended.
  const apply = step.action && RANK[step.action] > RANK[state] ? step.action : null;

  // Claim the report so two staff can't both apply it.
  const claimed = (await sql`
    update reports set status = 'actioned', decided_by = ${staff.id}, decided_at = now(), decision_note = ${clean}
    where id = ${reportId} and status = 'open' returning id`) as Row[];
  if (!claimed.length) return { ok: false, error: "This report was already handled. Refresh the page." };

  const targetId = r.target_id as string;
  const hideable =
    mature ? null : kind === "work" ? "artworks" : kind === "comment" ? "work_comments" : kind === "post" ? "posts" : kind === "message" && UUID.test(targetId) ? "messages" : kind === "copyright" && UUID.test(targetId) ? "artworks" : null;
  let contentRemoved = false;
  let markedMature = false;
  try {
    if (mature && UUID.test(targetId)) {
      const marked = (await (kind === "work"
        ? sql`update artworks set mature = true where id = ${targetId}::uuid and not mature returning id`
        : sql`update posts set mature = true where id = ${targetId}::uuid and not mature returning id`)) as Row[];
      markedMature = marked.length > 0;
    }
    if (hideable) {
      const hidden = (await (hideable === "artworks"
        ? sql`update artworks set hidden_at = now() where id = ${targetId}::uuid and hidden_at is null returning id`
        : hideable === "messages"
          ? sql`update messages set hidden_at = now() where id = ${targetId}::uuid and hidden_at is null returning id`
          : hideable === "posts"
            ? sql`update posts set hidden_at = now() where id = ${targetId}::uuid and hidden_at is null returning id`
            : sql`update work_comments set hidden_at = now() where id = ${targetId}::uuid and hidden_at is null returning id`)) as Row[];
      contentRemoved = hidden.length > 0;
    }
    if (targetUser) {
      const writes = [];
      if (apply) {
        writes.push(
          sql`update profiles set status = ${apply}, status_until = ${step.days ? new Date(Date.now() + step.days * 864e5).toISOString() : null}
              where user_id = ${targetUser}`,
          sql`insert into moderation_actions (report_id, staff_id, user_id, action, track, category, note, until)
              values (${reportId}, ${staff.id}, ${targetUser}, ${apply}, ${track}, ${category}, ${clean},
                      ${step.days ? new Date(Date.now() + step.days * 864e5).toISOString() : null})`
        );
      } else if (contentRemoved || decision === "violation") {
        // A confirmed violation that doesn't change the account yet (a first or second copyright notice, or a first
        // Mature mark, which is only a warning).
        writes.push(
          sql`insert into moderation_actions (report_id, staff_id, user_id, action, track, strike, category, note)
              values (${reportId}, ${staff.id}, ${targetUser}, ${mature ? "marked_mature" : "content_removed"}, ${track},
                      ${mature ? priorMarks > 0 : true}, ${category}, ${clean})`
        );
      }
      if (writes.length) await sql.transaction(writes);
    }
  } catch (err) {
    // Put the report back so it can be tried again.
    await sql`update reports set status = 'open', decided_by = null, decided_at = null, decision_note = '' where id = ${reportId}`;
    console.error("[moderation] could not apply decision", err);
    return { ok: false, error: "Couldn't apply that decision. Nothing was changed; try again." };
  }

  // Sign-in is blocked in Clerk for a removed account. If that fails the database still blocks every write.
  let warning = "";
  if (apply === "removed" && targetUser) {
    try {
      const { clerkClient } = await import("@clerk/nextjs/server");
      await (await clerkClient()).users.banUser(targetUser);
    } catch (err) {
      console.error("[moderation] could not ban in Clerk", err);
      warning = " The account is removed here, but blocking sign-in in Clerk failed. Ban them in the Clerk dashboard.";
    }
  }

  // A removed artist's orders that haven't shipped are cancelled and the buyers told (Terms 13.3).
  let cancelledOrders: string[] = [];
  if (apply === "removed" && targetUser) {
    try {
      cancelledOrders = ((await sql`
        update orders set status = 'cancelled', cancelled_at = now()
        where artist_id = ${targetUser} and status in ('awaiting_payment', 'paid') returning id`) as Row[]).map((o) => o.id as string);
    } catch (err) {
      console.error("[moderation] could not cancel orders", err);
      warning += " Their open orders could not be cancelled automatically. Cancel them by hand.";
    }
  }

  // Other open reports about the same thing are settled by the same decision.
  const same = (await sql`
    update reports set status = 'actioned', decided_by = ${staff.id}, decided_at = now(),
                       decision_note = 'Settled with another report about the same thing.'
    where status = 'open' and kind = ${kind} and target_id = ${targetId} returning id`) as Row[];

  notifyAfter(async () => [
    ...(targetUser
      ? await accountActioned({
          userId: targetUser,
          reportId,
          kind,
          category,
          contentRemoved,
          markedMature,
          action: apply,
          days: apply ? step.days : null,
          note: clean,
          copyrightStrike: track === "copyright",
        })
      : []),
    ...(await ordersCancelledForRemoval(cancelledOrders)),
    ...(await reportDecided(reportId)),
    ...(await Promise.all(same.map((x) => reportDecided(x.id as string)))).flat(),
  ]);
  return warning ? { ok: true, warning: warning.trim() } : { ok: true };
}
