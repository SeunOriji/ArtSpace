"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { auth } from "@clerk/nextjs/server";
import { asUser, db } from "@/lib/db";
import { ensureCurrentProfile } from "@/lib/profiles";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";
import { sendDirect } from "@/lib/email";
import {
  categoriesFor,
  responseHours,
  type ReportCategory,
  type ReportKind,
} from "@/lib/moderation";

type Result = { ok: true } | { ok: false; error: string };
type Row = Record<string, unknown>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS: ReportKind[] = ["work", "comment", "post", "message", "profile"];

/**
 * Files a report about a work, comment, post, message or profile. The report is stored by the
 * server, after it has checked that the thing exists and the reporter may see it, because people
 * can file reports but never read them back. A repeat of the same open report is quietly accepted.
 */
export async function submitReport(input: {
  kind: ReportKind;
  targetId: string;
  category: ReportCategory;
  details?: string;
}): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in to send a report." };
  await ensureCurrentProfile();
  if (!KINDS.includes(input.kind))
    return { ok: false, error: "That can't be reported." };
  if (!categoriesFor(input.kind).includes(input.category))
    return { ok: false, error: "Choose what's wrong." };
  const details = (input.details ?? "").trim().slice(0, 2000);
  if (input.category === "other" && details.length < 10)
    return { ok: false, error: "Tell us a little about what's wrong." };
  if (!(await allow(userId, "report"))) return { ok: false, error: SLOW_DOWN };

  const id = String(input.targetId ?? "").trim();
  let targetUser: string | null = null;
  let snapshot = "";
  let targetId = id;
  const sql = db();

  if (input.kind === "profile") {
    const [p] =
      (await sql`select user_id, username, display_name, bio from profiles where username = ${id.replace(/^@/, "").toLowerCase()}`) as Row[];
    if (!p) return { ok: false, error: "That person couldn't be found." };
    targetUser = p.user_id as string;
    targetId = targetUser;
    snapshot = `@${p.username} ${p.display_name ?? ""}\n${p.bio ?? ""}`.trim();
  } else {
    if (!UUID.test(id)) return { ok: false, error: "That can't be found." };
    if (input.kind === "work") {
      const [w] =
        (await sql`select artist_id, title, description from artworks where id = ${id} and status <> 'draft'`) as Row[];
      if (!w) return { ok: false, error: "That work can't be found." };
      targetUser = w.artist_id as string;
      snapshot = `${w.title}\n${w.description ?? ""}`.trim();
    } else if (input.kind === "comment") {
      const [c] =
        (await sql`select author_id, body from work_comments where id = ${id}`) as Row[];
      if (!c) return { ok: false, error: "That comment can't be found." };
      targetUser = c.author_id as string;
      snapshot = c.body as string;
    } else if (input.kind === "post") {
      const [p] =
        (await sql`select author_id, body from posts where id = ${id}`) as Row[];
      if (!p) return { ok: false, error: "That post can't be found." };
      targetUser = p.author_id as string;
      snapshot = p.body as string;
    } else {
      // A private message: only someone in the conversation can report it, and staff see only this message.
      const [rows] = await asUser(userId, (q) => [
        q`select sender_id, body from messages where id = ${id}`,
      ]);
      const m = (rows as Row[])[0];
      if (!m) return { ok: false, error: "That message can't be found." };
      targetUser = m.sender_id as string;
      snapshot = m.body as string;
    }
  }
  if (targetUser === userId) return { ok: false, error: "That's your own." };

  await sql`
    insert into reports (reporter_id, kind, target_id, target_user_id, category, details, snapshot, due_at)
    values (${userId}, ${input.kind}, ${targetId}, ${targetUser}, ${input.category}, ${details}, ${snapshot.slice(0, 3000)},
            now() + make_interval(hours => ${responseHours(input.category)}))
    on conflict (reporter_id, kind, target_id) where status = 'open' and reporter_id is not null do nothing`;
  return { ok: true };
}

export type CopyrightState = {
  ok: boolean;
  error?: string;
  reference?: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const text = (f: FormData, k: string, max: number) =>
  String(f.get(k) ?? "")
    .trim()
    .slice(0, max);

/**
 * A copyright notice (Terms 12.7) from a rights holder, who may have no ArtSpace account. Counted by
 * network address so it can't be used to flood the queue. They get a receipt by email straight away.
 */
export async function submitCopyrightNotice(
  _prev: CopyrightState,
  form: FormData,
): Promise<CopyrightState> {
  const name = text(form, "name", 120);
  const email = text(form, "email", 200);
  const address = text(form, "address", 300);
  const link = text(form, "link", 500);
  const description = text(form, "description", 2000);
  const signature = text(form, "signature", 120);
  if (!name || !address || !signature)
    return { ok: false, error: "Add your name, address and signature." };
  if (!EMAIL.test(email))
    return { ok: false, error: "Enter an email address we can reply to." };
  if (link.length < 5)
    return { ok: false, error: "Add a link to the content you're reporting." };
  if (description.length < 20)
    return {
      ok: false,
      error: "Describe your work and how it was copied, in a sentence or two.",
    };
  if (form.get("goodFaith") !== "on" || form.get("accurate") !== "on")
    return { ok: false, error: "Tick both statements to send the notice." };

  // On Vercel these headers are set by the platform, not the visitor.
  const h = await headers();
  const forwarded = (
    h.get("x-vercel-forwarded-for") ??
    h.get("x-real-ip") ??
    h.get("x-forwarded-for") ??
    "unknown"
  )
    .split(",")[0]
    .trim();
  const key = `ip:${createHash("sha256").update(forwarded).digest("hex").slice(0, 16)}`;
  if (!(await allow(key, "copyright"))) return { ok: false, error: SLOW_DOWN };

  // If the link is to one of our works, point the report at the work and its artist.
  const sql = db();
  const workId = link.match(/\/works\/([0-9a-f-]{36})/i)?.[1];
  let targetUser: string | null = null;
  let targetId = link;
  if (workId && UUID.test(workId)) {
    const [w] =
      (await sql`select artist_id from artworks where id = ${workId}`) as Row[];
    if (w) {
      targetUser = w.artist_id as string;
      targetId = workId;
    }
  }
  const [row] = (await sql`
    insert into reports (reporter_contact, kind, target_id, target_user_id, category, details, due_at)
    values (${`${name} | ${email} | ${address} | signed: ${signature}`}, 'copyright', ${targetId}, ${targetUser}, 'copyright',
            ${description}, now() + make_interval(hours => ${responseHours("copyright")}))
    returning id`) as Row[];
  const reference = String(row.id).slice(0, 8).toUpperCase();

  if (await allow("site:copyright-receipts", "receipt"))
    await sendDirect(email, `copyright-receipt:${row.id}`, {
      subject: `We've received your copyright notice (${reference})`,
      heading: "We've received your notice",
      paragraphs: [
        `Your reference is ${reference}. A reviewer will check your notice and, if it's complete, remove or disable access to the content within 48 hours. We'll tell the person who posted it.`,
        "If we need more from you, we'll reply to this address.",
      ],
    });
  return { ok: true, reference };
}
