"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { asUser } from "@/lib/db";
import { ensureCurrentProfile } from "@/lib/profiles";
import { formatNaira } from "@/lib/utils";

type Row = Record<string, unknown>;
const iso = (v: unknown) => new Date(v as string).toISOString();

// Notifications ---------------------------------------------------------------

export type ActivityKind = "like" | "comment" | "sale" | "order" | "commission" | "quote";

export interface Activity {
  id: string;
  kind: ActivityKind;
  actorName: string;
  actorAvatar: string | null;
  /** Plain sentence parts; bold parts are names and titles. */
  parts: { text: string; bold?: boolean }[];
  image: string | null;
  href: string;
  createdAt: string;
}

/**
 * What happened to the signed-in person's works, orders and commissions, newest first.
 * Built from the activity itself, so there's nothing separate to keep in step.
 */
export async function getActivity(): Promise<{ items: Activity[]; readAt: string | null }> {
  const { userId } = await auth();
  if (!userId) return { items: [], readAt: null };
  const actor = `coalesce(nullif(p.display_name, ''), p.username) as actor, p.avatar_url as avatar`;
  const [likes, comments, sales, orders, requests, quotes, me] = await asUser(userId, (sql) => [
    sql.query(
      `select l.work_id || l.user_id as key, l.created_at, a.id as work_id, a.title, a.image_url, ${actor}
       from work_likes l join artworks a on a.id = l.work_id join profiles p on p.user_id = l.user_id
       where a.artist_id = $1 and l.user_id <> $1 order by l.created_at desc limit 40`,
      [userId]
    ),
    sql.query(
      `select c.id as key, c.created_at, c.body, a.id as work_id, a.title, a.image_url, ${actor}
       from work_comments c join artworks a on a.id = c.work_id join profiles p on p.user_id = c.author_id
       where a.artist_id = $1 and c.author_id <> $1 order by c.created_at desc limit 40`,
      [userId]
    ),
    sql.query(
      `select o.id as key, o.created_at, o.number, o.total,
              (select i.title from order_items i where i.order_id = o.id limit 1) as title,
              (select i.image_url from order_items i where i.order_id = o.id limit 1) as image_url,
              (select count(*) from order_items i where i.order_id = o.id) as n, ${actor}
       from orders o join profiles p on p.user_id = o.buyer_id
       where o.artist_id = $1 order by o.created_at desc limit 30`,
      [userId]
    ),
    sql.query(
      `select o.id || o.status as key, coalesce(o.delivered_at, o.shipped_at, o.paid_at, o.cancelled_at) as created_at,
              o.status, o.number,
              (select i.image_url from order_items i where i.order_id = o.id limit 1) as image_url, ${actor}
       from orders o join profiles p on p.user_id = o.artist_id
       where o.buyer_id = $1 and o.status in ('paid', 'shipped', 'cancelled')
       order by 2 desc limit 30`,
      [userId]
    ),
    sql.query(
      `select k.id as key, k.created_at, k.title, ${actor}
       from commissions k join profiles p on p.user_id = k.collector_id
       where k.artist_id = $1 order by k.created_at desc limit 30`,
      [userId]
    ),
    sql.query(
      `select k.id as key, k.quoted_at as created_at, k.title, (k.quote->>'total')::bigint as total, ${actor}
       from commissions k join profiles p on p.user_id = k.artist_id
       where k.collector_id = $1 and k.quoted_at is not null order by k.quoted_at desc limit 30`,
      [userId]
    ),
    sql`select notifications_read_at from profiles where user_id = ${userId}`,
  ]);

  const base = (r: Row) => ({ actorName: r.actor as string, actorAvatar: (r.avatar as string) || null, createdAt: iso(r.created_at) });
  const items: Activity[] = [
    ...(likes as Row[]).map((r) => ({
      ...base(r),
      id: `like-${r.key}`,
      kind: "like" as const,
      parts: [{ text: r.actor as string, bold: true }, { text: " liked " }, { text: r.title as string, bold: true }],
      image: r.image_url as string,
      href: `/works/${r.work_id}`,
    })),
    ...(comments as Row[]).map((r) => ({
      ...base(r),
      id: `comment-${r.key}`,
      kind: "comment" as const,
      parts: [
        { text: r.actor as string, bold: true },
        { text: " commented on " },
        { text: r.title as string, bold: true },
        { text: `: “${String(r.body).slice(0, 120)}”` },
      ],
      image: r.image_url as string,
      href: `/works/${r.work_id}`,
    })),
    ...(sales as Row[]).map((r) => ({
      ...base(r),
      id: `sale-${r.key}`,
      kind: "sale" as const,
      parts: [
        { text: r.actor as string, bold: true },
        { text: " ordered " },
        { text: Number(r.n) > 1 ? `${r.title} and ${Number(r.n) - 1} more` : (r.title as string), bold: true },
        { text: `, ${formatNaira(Number(r.total))}. Order ${r.number}.` },
      ],
      image: (r.image_url as string) ?? null,
      href: "/dashboard/sales",
    })),
    ...(orders as Row[]).map((r) => ({
      ...base(r),
      id: `order-${r.key}`,
      kind: "order" as const,
      parts: [
        { text: r.actor as string, bold: true },
        {
          text:
            r.status === "paid"
              ? ` confirmed your payment for order ${r.number}.`
              : r.status === "shipped"
                ? ` shipped order ${r.number}. Confirm it when it arrives.`
                : ` cancelled order ${r.number}.`,
        },
      ],
      image: (r.image_url as string) ?? null,
      href: "/collector/collection",
    })),
    ...(requests as Row[]).map((r) => ({
      ...base(r),
      id: `commission-${r.key}`,
      kind: "commission" as const,
      parts: [{ text: r.actor as string, bold: true }, { text: " asked you for a commission: " }, { text: r.title as string, bold: true }],
      image: null,
      href: "/dashboard/commissions",
    })),
    ...(quotes as Row[]).map((r) => ({
      ...base(r),
      id: `quote-${r.key}`,
      kind: "quote" as const,
      parts: [
        { text: r.actor as string, bold: true },
        { text: " sent you a quote for " },
        { text: r.title as string, bold: true },
        { text: `, ${formatNaira(Number(r.total))}.` },
      ],
      image: null,
      href: "/collector/commissions",
    })),
  ]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 80);

  const readAt = (me as Row[])[0]?.notifications_read_at;
  return { items, readAt: readAt ? iso(readAt) : null };
}

export async function markNotificationsRead(): Promise<void> {
  const { userId } = await auth();
  if (!userId) return;
  await asUser(userId, (sql) => [sql`update profiles set notifications_read_at = now() where user_id = ${userId}`]);
}

// Settings --------------------------------------------------------------------

export type NotificationKey = "sales" | "commissions" | "comments" | "events" | "messages" | "follows";
export type PayoutProvider = "paystack" | "stripe";

export interface AccountSettings {
  notifications: Record<NotificationKey, boolean>;
  payoutProvider: PayoutProvider | null;
  payoutCurrency: "NGN" | "USD" | "GBP";
}

// A "use server" file may only export async functions, so this stays private.
const DEFAULT_SETTINGS: AccountSettings = {
  notifications: { sales: true, commissions: true, comments: true, events: true, messages: true, follows: true },
  payoutProvider: null,
  payoutCurrency: "NGN",
};

function cleanSettings(s: Partial<AccountSettings> | null | undefined): AccountSettings {
  const n = s?.notifications ?? DEFAULT_SETTINGS.notifications;
  return {
    notifications: {
      sales: n.sales !== false,
      commissions: n.commissions !== false,
      comments: n.comments !== false,
      events: n.events !== false,
      messages: n.messages !== false,
      follows: n.follows !== false,
    },
    payoutProvider: s?.payoutProvider === "paystack" || s?.payoutProvider === "stripe" ? s.payoutProvider : null,
    payoutCurrency: s?.payoutCurrency === "USD" || s?.payoutCurrency === "GBP" ? s.payoutCurrency : "NGN",
  };
}

export async function getMySettings(): Promise<AccountSettings> {
  const { userId } = await auth();
  if (!userId) return DEFAULT_SETTINGS;
  const [rows] = await asUser(userId, (sql) => [sql`select my_settings() as s`]);
  return cleanSettings((rows as Row[])[0]?.s as Partial<AccountSettings>);
}

export async function saveMySettings(settings: AccountSettings): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  await ensureCurrentProfile();
  const clean = cleanSettings(settings);
  await asUser(userId, (sql) => [
    sql`update profiles set settings = ${JSON.stringify(clean)}::jsonb where user_id = ${userId}`,
  ]);
  return { ok: true };
}

// Verification ----------------------------------------------------------------

export type VerificationState = "not-started" | "in-review" | "verified" | "rejected";

export interface MyVerification {
  status: VerificationState;
  submittedAt: string | null;
  craftWorkId: string | null;
  note: string;
}

export async function getMyVerification(): Promise<MyVerification> {
  const { userId } = await auth();
  if (!userId) return { status: "not-started", submittedAt: null, craftWorkId: null, note: "" };
  const [rows] = await asUser(userId, (sql) => [
    sql`select status, submitted_at, craft_work_id, note from verification_requests where user_id = ${userId}`,
  ]);
  const r = (rows as Row[])[0];
  if (!r) return { status: "not-started", submittedAt: null, craftWorkId: null, note: "" };
  return {
    status: (r.status as string).replace("_", "-") as VerificationState,
    submittedAt: iso(r.submitted_at),
    craftWorkId: (r.craft_work_id as string | null) ?? null,
    note: r.note as string,
  };
}

/** Published works of the artist's that have a Proof-of-Craft video, to pick from. */
export async function getCraftVideoWorks(): Promise<{ id: string; title: string; imageUrl: string }[]> {
  const { userId } = await auth();
  if (!userId) return [];
  const [rows] = await asUser(userId, (sql) => [
    sql`select id, title, image_url from artworks
        where artist_id = ${userId} and status <> 'draft' and craft_video_url is not null
        order by created_at desc limit 50`,
  ]);
  return (rows as Row[]).map((r) => ({ id: r.id as string, title: r.title as string, imageUrl: r.image_url as string }));
}

export async function submitVerification(input: {
  identityPath: string;
  studioPath: string;
  craftWorkId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  const profile = await ensureCurrentProfile();
  if (profile?.role !== "artist") return { ok: false, error: "Only artists can be verified." };
  const prefix = `verification/${userId}/`;
  if (!input.identityPath.startsWith(`${prefix}identity-`) || !input.studioPath.startsWith(`${prefix}studio-`))
    return { ok: false, error: "Upload your ID and studio photo again." };
  const works = await getCraftVideoWorks();
  if (!works.some((w) => w.id === input.craftWorkId))
    return { ok: false, error: "Pick one of your published works that has a Proof-of-Craft video." };
  try {
    await asUser(userId, (sql) => [
      sql`insert into verification_requests (user_id, identity_path, studio_path, craft_work_id)
          values (${userId}, ${input.identityPath}, ${input.studioPath}, ${input.craftWorkId})
          on conflict (user_id) do update
            set status = 'in_review', identity_path = excluded.identity_path, studio_path = excluded.studio_path,
                craft_work_id = excluded.craft_work_id, submitted_at = now()`,
    ]);
  } catch {
    return { ok: false, error: "Your documents are already being reviewed." };
  }
  revalidatePath("/dashboard/verification");
  return { ok: true };
}
