import "server-only";
import { db } from "@/lib/db";

/**
 * Email goes through a queue table (`email_outbox`): a notice is written there first, then sent.
 * Anything that fails to send stays queued and is retried by `/api/cron/email`, so a failed
 * request or a provider outage doesn't lose mail.
 *
 * Sending uses Resend's HTTP API. Without `RESEND_API_KEY` nothing is sent: emails are printed
 * to the server log in development and marked "skipped", so turning the key on later doesn't
 * flood people with old notices.
 */

type Row = Record<string, unknown>;

export type NotificationKey = "sales" | "commissions" | "comments" | "events" | "messages" | "follows";

const DEFAULT_ON: Record<NotificationKey, boolean> = {
  sales: true,
  commissions: true,
  comments: true,
  events: true,
  messages: true,
  follows: true,
};

export function siteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (prod) return `https://${prod}`;
  return "http://localhost:3000";
}

const FROM = () => process.env.EMAIL_FROM || "ArtSpace <onboarding@resend.dev>";

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface EmailContent {
  subject: string;
  /** Short heading at the top of the email. */
  heading: string;
  /** Plain paragraphs. Text is escaped. */
  paragraphs: string[];
  /** The one thing to do next. `href` is a path on the site. */
  action?: { label: string; href: string };
  /** Which setting turns this kind of email off, shown in the footer. Omit for emails that can't be turned off. */
  setting?: NotificationKey;
  /** Where that setting lives; artists and collectors have different pages. */
  settingsHref?: string;
}

export function render(c: EmailContent): { html: string; text: string } {
  const base = siteUrl();
  const actionUrl = c.action ? `${base}${c.action.href}` : null;
  const footer = c.setting
    ? `You're getting this because these emails are on in your ArtSpace settings. <a href="${base}${c.settingsHref ?? "/dashboard/settings"}" style="color:#8a8580">Change which emails you get</a>.`
    : "You're getting this because of activity on your ArtSpace account.";

  const html = `<!doctype html>
<html><body style="margin:0;background:#f4f2ef;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1c1a18">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="height:4px;background:linear-gradient(135deg,#CC6B45,#DDA94A);background-color:#CC6B45"></td></tr>
<tr><td style="padding:28px 32px 8px;font-size:15px;font-weight:700;letter-spacing:.2px;color:#CC6B45">ArtSpace</td></tr>
<tr><td style="padding:8px 32px 0;font-size:21px;font-weight:700;line-height:1.3">${escape(c.heading)}</td></tr>
${c.paragraphs
  .map((p) => `<tr><td style="padding:12px 32px 0;font-size:15px;line-height:1.6;color:#3d3935">${escape(p)}</td></tr>`)
  .join("\n")}
${
  actionUrl
    ? `<tr><td style="padding:24px 32px 4px"><a href="${escape(actionUrl)}" style="display:inline-block;background:#CC6B45;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:8px">${escape(c.action!.label)}</a></td></tr>`
    : ""
}
<tr><td style="padding:28px 32px 28px;font-size:12px;line-height:1.5;color:#8a8580">${footer}</td></tr>
</table>
</td></tr></table>
</body></html>`;

  const text = [
    c.heading,
    "",
    ...c.paragraphs.flatMap((p) => [p, ""]),
    ...(actionUrl ? [`${c.action!.label}: ${actionUrl}`, ""] : []),
    c.setting ? `Change which emails you get: ${base}${c.settingsHref ?? "/dashboard/settings"}` : "",
  ].join("\n");

  return { html, text };
}

/** Whether this person wants this kind of email, from their saved settings. */
async function wants(userId: string, key: NotificationKey): Promise<boolean> {
  const [row] = (await db()`select settings from profiles where user_id = ${userId}`) as Row[];
  if (!row) return false;
  const n = ((row.settings as { notifications?: Partial<Record<NotificationKey, boolean>> }) ?? {}).notifications ?? {};
  return typeof n[key] === "boolean" ? (n[key] as boolean) : DEFAULT_ON[key];
}

/**
 * Queues an email to one person. Skips it if they've turned that kind off, or if the same
 * `dedupeKey` was queued before. Returns the queued id, or null.
 */
export async function queueEmail(userId: string, kind: string, dedupeKey: string, content: EmailContent) {
  if (content.setting && !(await wants(userId, content.setting))) return null;
  const { html, text } = render(content);
  const rows = (await db()`
    insert into email_outbox (user_id, kind, dedupe_key, subject, html, body_text)
    values (${userId}, ${kind}, ${dedupeKey}, ${content.subject}, ${html}, ${text})
    on conflict (dedupe_key) do nothing
    returning id`) as Row[];
  return (rows[0]?.id as string) ?? null;
}

async function emailAddressOf(userId: string): Promise<string | null> {
  try {
    const { clerkClient } = await import("@clerk/nextjs/server");
    const user = await (await clerkClient()).users.getUser(userId);
    return user.primaryEmailAddress?.emailAddress ?? user.emailAddresses[0]?.emailAddress ?? null;
  } catch {
    return null;
  }
}

const MAX_ATTEMPTS = 5;

/** Sends queued emails: the given ids, or else everything still pending. */
export async function sendQueued(ids?: string[]): Promise<{ sent: number; failed: number; skipped: number }> {
  const sql = db();
  const rows = (
    ids
      ? await sql`select * from email_outbox where id = any(${ids}::uuid[]) and status = 'pending'`
      : await sql`select * from email_outbox where status = 'pending' order by created_at limit 100`
  ) as Row[];
  const key = process.env.RESEND_API_KEY;
  const tally = { sent: 0, failed: 0, skipped: 0 };

  for (const r of rows) {
    // Claim the row so two senders don't both send it.
    const claimed = (await sql`
      update email_outbox set attempts = attempts + 1
      where id = ${r.id as string} and status = 'pending' and attempts = ${Number(r.attempts)}
      returning id`) as Row[];
    if (!claimed.length) continue;

    if (!key) {
      if (process.env.NODE_ENV !== "production") {
        console.log(`[email] not sent (no RESEND_API_KEY) to user ${r.user_id}: ${r.subject}\n${r.body_text}`);
      }
      await sql`update email_outbox set status = 'skipped', last_error = 'RESEND_API_KEY not set' where id = ${r.id as string}`;
      tally.skipped++;
      continue;
    }

    const to = await emailAddressOf(r.user_id as string);
    if (!to) {
      await sql`update email_outbox set status = 'skipped', last_error = 'No email address' where id = ${r.id as string}`;
      tally.skipped++;
      continue;
    }

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          // Resend won't send the same email twice for the same key within 24 hours.
          "Idempotency-Key": r.id as string,
        },
        body: JSON.stringify({ from: FROM(), to: [to], subject: r.subject, html: r.html, text: r.body_text }),
      });
      if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
      await sql`update email_outbox set status = 'sent', sent_at = now(), last_error = null where id = ${r.id as string}`;
      tally.sent++;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const final = Number(r.attempts) + 1 >= MAX_ATTEMPTS;
      await sql`update email_outbox set status = ${final ? "failed" : "pending"}, last_error = ${message}
                where id = ${r.id as string}`;
      tally.failed++;
    }
  }
  return tally;
}

/**
 * Sends one email straight away, to an address that isn't an ArtSpace account (for example the
 * receipt for a copyright notice from someone with no account). Best effort: returns false if it
 * couldn't be sent. Nothing is stored, so don't use it for anything that must not be lost.
 */
export async function sendDirect(to: string, idempotencyKey: string, content: EmailContent): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const { html, text } = render(content);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({ from: FROM(), to: [to], subject: content.subject, html, text }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
