"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { currentOwnerId, currentStaff, currentStaffId, staffRole } from "@/lib/staff";
import { applyDecision } from "@/lib/moderate";
import { decideAppeal, fileAppeal } from "@/lib/appeals";
import { markCourtProceedings, startCounterNoticeClock } from "@/lib/counter-notice";
import { notifyAfter, verificationDecided } from "@/lib/notify";

type Result = { ok: true } | { ok: false; error: string };

/**
 * Staff approve or reject an artist's verification request. Runs as the owner because artists
 * can't change their own status; staff are checked by hand first. A rejection needs a note,
 * which the artist sees on their verification page and in the email.
 */
export async function decideVerification(artistId: string, verified: boolean, note: string): Promise<Result> {
  const staffId = await currentStaffId();
  if (!staffId) return { ok: false, error: "Only ArtSpace staff can review verification." };
  if (artistId === staffId) return { ok: false, error: "You can't review your own verification. Ask another staff member." };
  const clean = note.trim().slice(0, 1000);
  if (!verified && clean.length < 5) return { ok: false, error: "Tell the artist what to fix." };
  const rows = (await db()`
    update verification_requests
    set status = ${verified ? "verified" : "rejected"}, note = ${verified ? "" : clean}, reviewed_at = now()
    where user_id = ${artistId} and status = 'in_review'
    returning user_id`) as Record<string, unknown>[];
  if (!rows.length) return { ok: false, error: "This request was already reviewed. Refresh the page." };
  revalidatePath("/staff/verification");
  notifyAfter(() => verificationDecided(artistId, verified, clean));
  return { ok: true };
}

/** Staff decide a report: dismiss it, confirm a violation, or remove the account at once. See lib/moderate.ts. */
export async function decideReport(
  reportId: string,
  decision: "dismiss" | "violation" | "zero_tolerance",
  note: string
): Promise<{ ok: true; warning?: string } | { ok: false; error: string }> {
  const staff = await currentStaff();
  if (!staff) return { ok: false, error: "Only ArtSpace staff can decide reports." };
  const result = await applyDecision(staff.id, reportId, decision, note);
  revalidatePath("/staff/reports");
  revalidatePath("/staff");
  return result;
}

/** The owner adds a moderator by username. Moderators can handle reports and verification, nothing else. */
export async function addModerator(username: string): Promise<Result> {
  const ownerId = await currentOwnerId();
  if (!ownerId) return { ok: false, error: "Only an owner can add staff." };
  const handle = username.trim().replace(/^@/, "").toLowerCase();
  if (!handle) return { ok: false, error: "Enter a username." };
  const sql = db();
  const [person] = (await sql`select user_id, username, account_state(user_id) as state from profiles where username = ${handle}`) as Record<string, string>[];
  if (!person) return { ok: false, error: `No one on ArtSpace has the username @${handle}.` };
  if (person.state !== "active") return { ok: false, error: "That account is restricted, so it can't be staff." };
  if (await staffRole(person.user_id)) return { ok: false, error: `@${person.username} is already staff.` };
  await sql.transaction([
    sql`insert into staff (user_id, added_by) values (${person.user_id}, ${ownerId}) on conflict do nothing`,
    sql`insert into staff_log (actor_id, target_id, action) values (${ownerId}, ${person.user_id}, 'added')`,
  ]);
  revalidatePath("/staff/team");
  return { ok: true };
}

/** The owner takes a moderator's access away straight away. Owners themselves are set in STAFF_USER_IDS. */
export async function removeModerator(userId: string): Promise<Result> {
  const ownerId = await currentOwnerId();
  if (!ownerId) return { ok: false, error: "Only an owner can remove staff." };
  const sql = db();
  const gone = (await sql`delete from staff where user_id = ${userId} returning user_id`) as Record<string, unknown>[];
  if (!gone.length) return { ok: false, error: "That person isn't a moderator." };
  await sql`insert into staff_log (actor_id, target_id, action) values (${ownerId}, ${userId}, 'removed')`;
  revalidatePath("/staff/team");
  return { ok: true };
}

/** Staff decide an appeal. Someone who took part in the original decision can't decide it. See lib/appeals.ts. */
export async function decideAppealAction(
  appealId: string,
  decision: "uphold" | "reject",
  note: string
): Promise<{ ok: true; warning?: string } | { ok: false; error: string }> {
  const staff = await currentStaff();
  if (!staff) return { ok: false, error: "Only ArtSpace staff can decide appeals." };
  const result = await decideAppeal(staff.id, appealId, decision, note);
  revalidatePath("/staff/appeals");
  revalidatePath("/staff");
  return result;
}

/**
 * Someone whose account was removed can't sign in to use the appeal form, so they write to the appeals address
 * instead. Staff record it here against their latest decision that hasn't been appealed.
 */
export async function recordEmailAppeal(username: string, message: string): Promise<Result> {
  const staffId = await currentStaffId();
  if (!staffId) return { ok: false, error: "Only ArtSpace staff can record appeals." };
  const handle = username.trim().replace(/^@/, "").toLowerCase();
  const [person] = (await db()`select user_id from profiles where username = ${handle}`) as { user_id: string }[];
  if (!person) return { ok: false, error: `No one has the username @${handle}.` };
  const [r] = (await db()`
    select r.id from reports r
    where r.target_user_id = ${person.user_id} and r.status = 'actioned' and not exists (select 1 from appeals a where a.report_id = r.id)
    order by r.decided_at desc limit 1`) as { id: string }[];
  if (!r) return { ok: false, error: "That person has no decision waiting to be appealed." };
  const result = await fileAppeal(person.user_id, r.id, message);
  revalidatePath("/staff/appeals");
  return result;
}

/** The person who sent a copyright notice told us they've started court proceedings, so the work stays down (Terms 12.8). */
export async function recordCourtProceedings(counterNoticeId: string): Promise<Result> {
  const staffId = await currentStaffId();
  if (!staffId) return { ok: false, error: "Only ArtSpace staff can do that." };
  const done = await markCourtProceedings(staffId, counterNoticeId);
  revalidatePath("/staff/appeals");
  return done ? { ok: true } : { ok: false, error: "That counter-notice was already settled. Refresh the page." };
}

/** Staff forwarded a counter-notice to the claimant by hand, so the 14-day wait starts now (Terms 12.8). */
export async function recordCounterNoticeSent(counterNoticeId: string): Promise<Result> {
  const staffId = await currentStaffId();
  if (!staffId) return { ok: false, error: "Only ArtSpace staff can do that." };
  const done = await startCounterNoticeClock(counterNoticeId);
  revalidatePath("/staff/appeals");
  return done ? { ok: true } : { ok: false, error: "That counter-notice was already started. Refresh the page." };
}
