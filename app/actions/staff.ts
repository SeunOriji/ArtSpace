"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { currentStaff, currentStaffId } from "@/lib/staff";
import { applyDecision } from "@/lib/moderate";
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
