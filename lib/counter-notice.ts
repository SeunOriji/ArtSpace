import "server-only";
import { db } from "@/lib/db";
import { queueEmail, sendDirect } from "@/lib/email";
import { reverseDecision } from "@/lib/appeals";
import { APPEAL_DAYS } from "@/lib/moderation";

type Row = Record<string, unknown>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WAIT_DAYS = 14;

export interface CopyrightDecision {
  reportId: string;
  details: string;
  decidedAt: string;
  counterBy: string;
  sent: boolean;
}

/** Copyright takedowns against this person in the last 14 days, and whether a counter-notice was already sent for each. */
export async function counterableDecisions(userId: string): Promise<CopyrightDecision[]> {
  const rows = (await db()`
    select r.id, r.details, r.decided_at, exists (select 1 from counter_notices c where c.report_id = r.id) as sent
    from reports r
    where r.target_user_id = ${userId} and r.kind = 'copyright' and r.status = 'actioned'
      and r.decided_at > now() - make_interval(days => ${APPEAL_DAYS})
    order by r.decided_at desc`) as Row[];
  return rows.map((r) => ({
    reportId: r.id as string,
    details: r.details as string,
    decidedAt: new Date(r.decided_at as string).toISOString(),
    counterBy: new Date(new Date(r.decided_at as string).getTime() + APPEAL_DAYS * 864e5).toISOString(),
    sent: r.sent === true,
  }));
}

/**
 * A counter-notice (Terms 12.8). It's sent on to the person who sent the copyright notice, who has 14 days to tell us
 * they've started court proceedings. If they don't, the work comes back.
 */
export async function fileCounterNotice(
  userId: string,
  input: { reportId: string; fullName: string; address: string; email: string; statement: string; agree: boolean }
): Promise<{ ok: true; restoreAfter: string | null } | { ok: false; error: string }> {
  const fullName = input.fullName.trim();
  const address = input.address.trim();
  const email = input.email.trim();
  const statement = input.statement.trim();
  if (!UUID.test(input.reportId)) return { ok: false, error: "Choose which takedown this is about." };
  if (fullName.length < 2 || address.length < 5) return { ok: false, error: "Add your full name and postal address." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "Add a valid email address." };
  if (statement.length < 10) return { ok: false, error: "Explain, in at least a sentence, why you believe it was removed by mistake." };
  if (!input.agree) return { ok: false, error: "You need to agree to the statements to send a counter-notice." };

  const sql = db();
  const [r] = (await sql`
    select id, reporter_contact from reports
    where id = ${input.reportId} and target_user_id = ${userId} and kind = 'copyright' and status = 'actioned'
      and decided_at > now() - make_interval(days => ${APPEAL_DAYS})`) as Row[];
  if (!r) return { ok: false, error: "That takedown can't be countered. It may be older than 14 days." };
  // 'infinity' means the claimant hasn't been told yet, so the work isn't restored. The 14 days start once they have been.
  const made = (await sql`
    insert into counter_notices (user_id, report_id, full_name, address, email, statement, restore_after)
    values (${userId}, ${input.reportId}, ${fullName}, ${address}, ${email}, ${statement}, 'infinity')
    on conflict (report_id) do nothing returning id`) as Row[];
  if (!made.length) return { ok: false, error: "You've already sent a counter-notice for this takedown." };

  // Forward it to whoever sent the copyright notice. Their email is the second part of what they gave us.
  const claimant = String(r.reporter_contact ?? "").split("|")[1]?.trim();
  const restoreAfter = new Date(Date.now() + WAIT_DAYS * 864e5).toISOString();
  let told = false;
  if (claimant && claimant.includes("@")) {
    told = await sendDirect(claimant, `counter-notice:${made[0].id}`, {
      subject: "A counter-notice about your copyright notice on ArtSpace",
      heading: "The person you reported says it was a mistake",
      paragraphs: [
        "The content you reported was removed. The person who posted it has sent a counter-notice saying they believe it was removed by mistake.",
        `Name: ${fullName}. Address: ${address}. Email: ${email}.`,
        `What they wrote: “${statement}”`,
        `We will put the content back on ${new Date(restoreAfter).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}, unless before then you tell us that you've started court proceedings. Reply to this email or write to the copyright address on our Contact page to tell us.`,
      ],
    });
  }
  if (told) {
    await sql`update counter_notices set restore_after = ${restoreAfter} where id = ${made[0].id as string} and restore_after = 'infinity'`;
    return { ok: true, restoreAfter };
  }
  // The email couldn't be sent (no address, or email is off). Staff forward it by hand and start the clock.
  return { ok: true, restoreAfter: null };
}

/** Staff record that the person who sent the notice has started court proceedings, so the work stays down. */
export async function markCourtProceedings(staffId: string, id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const done = (await db()`
    update counter_notices set status = 'court', decided_by = ${staffId} where id = ${id} and status = 'waiting' returning id`) as Row[];
  return done.length > 0;
}

/**
 * Puts back work whose counter-notice has waited 14 days with no court proceedings reported. Run by the scheduled job.
 * Returns how many were restored.
 */
export async function restoreCountered(): Promise<number> {
  const sql = db();
  const due = (await sql`
    select c.id, c.user_id, c.report_id, r.kind, r.target_id, r.category
    from counter_notices c join reports r on r.id = c.report_id
    where c.status = 'waiting' and c.restore_after <= now() limit 20`) as Row[];
  let restored = 0;
  for (const c of due) {
    // Claim it first so two runs can't both restore it.
    const claimed = (await sql`update counter_notices set status = 'restored', decided_by = 'system' where id = ${c.id as string} and status = 'waiting' returning id`) as Row[];
    if (!claimed.length) continue;
    const res = await reverseDecision({
      reportId: c.report_id as string,
      userId: c.user_id as string,
      staffId: "system",
      note: "Restored after a counter-notice. No court proceedings were reported within 14 days.",
      kind: c.kind as string,
      targetId: c.target_id as string,
      category: c.category as string,
    });
    if (!res.ok) {
      await sql`update counter_notices set status = 'waiting', decided_by = null where id = ${c.id as string}`;
      continue;
    }
    restored++;
    await queueEmail(c.user_id as string, "counter-notice-restored", `counter-notice-restored:${c.id}`, {
      subject: "Your work is back on ArtSpace",
      heading: "We restored your work",
      paragraphs: [
        "Your counter-notice stood: the person who sent the copyright notice didn't tell us they'd started court proceedings within 14 days.",
        "The copyright notice no longer counts against your account.",
      ],
      action: { label: "Open ArtSpace", href: "/" },
    });
  }
  return restored;
}

/** Staff have passed the counter-notice to the claimant by hand. The 14 days start now. */
export async function startCounterNoticeClock(id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const done = (await db()`
    update counter_notices set restore_after = now() + make_interval(days => ${WAIT_DAYS})
    where id = ${id} and status = 'waiting' and restore_after = 'infinity' returning id`) as Row[];
  return done.length > 0;
}
