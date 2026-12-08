import "server-only";
import { db } from "@/lib/db";

type Row = Record<string, unknown>;

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

export interface SaleEvent {
  at: string;
  number: string;
  buyer: string;
  total: number;
  items: { workId: string | null; title: string; price: number }[];
}

export interface AnalyticsData {
  /** Paid orders (paid, shipped or delivered), by when payment was confirmed. */
  sales: SaleEvent[];
  /** Completed commissions, by when they were completed. */
  commissions: { at: string; title: string; total: number }[];
  commissionCounts: { requested: number; active: number; completed: number };
  likes: { at: string; workId: string }[];
  comments: { at: string; workId: string }[];
  works: { id: string; title: string; image: string }[];
}

/** Everything the artist's analytics page counts, all time. The page filters by range. */
export async function getArtistAnalytics(userId: string): Promise<AnalyticsData> {
  const sql = db();
  const [sales, items, commissions, counts, likes, comments, works] = (await Promise.all([
    sql`select o.id, o.number, o.total, o.paid_at, coalesce(nullif(p.display_name, ''), p.username) as buyer
        from orders o join profiles p on p.user_id = o.buyer_id
        where o.artist_id = ${userId} and o.status in ('paid', 'shipped', 'delivered') and o.paid_at is not null
        order by o.paid_at desc limit 2000`,
    sql`select i.order_id, i.work_id, i.title, i.price from order_items i join orders o on o.id = i.order_id
        where o.artist_id = ${userId} and o.status in ('paid', 'shipped', 'delivered')`,
    sql`select title, completed_at, (quote->>'total')::bigint as total from commissions
        where artist_id = ${userId} and status = 'completed' and completed_at is not null`,
    sql`select count(*) filter (where status in ('requested', 'quoted')) as requested,
               count(*) filter (where status = 'active') as active,
               count(*) filter (where status = 'completed') as completed
        from commissions where artist_id = ${userId}`,
    sql`select l.created_at, l.work_id from work_likes l join artworks a on a.id = l.work_id
        where a.artist_id = ${userId} and l.user_id <> ${userId} order by l.created_at desc limit 5000`,
    sql`select c.created_at, c.work_id from work_comments c join artworks a on a.id = c.work_id
        where a.artist_id = ${userId} and c.author_id <> ${userId} order by c.created_at desc limit 5000`,
    sql`select id, title, image_url from artworks where artist_id = ${userId}`,
  ])) as Row[][];

  const byOrder = new Map<string, SaleEvent["items"]>();
  for (const i of items) {
    const list = byOrder.get(i.order_id as string) ?? [];
    list.push({ workId: (i.work_id as string | null) ?? null, title: i.title as string, price: Number(i.price) });
    byOrder.set(i.order_id as string, list);
  }
  const c = counts[0] ?? {};

  return {
    sales: sales.map((s) => ({
      at: iso(s.paid_at),
      number: s.number as string,
      buyer: s.buyer as string,
      total: Number(s.total),
      items: byOrder.get(s.id as string) ?? [],
    })),
    commissions: commissions.map((k) => ({ at: iso(k.completed_at), title: k.title as string, total: Number(k.total ?? 0) })),
    commissionCounts: { requested: Number(c.requested ?? 0), active: Number(c.active ?? 0), completed: Number(c.completed ?? 0) },
    likes: likes.map((l) => ({ at: iso(l.created_at), workId: l.work_id as string })),
    comments: comments.map((l) => ({ at: iso(l.created_at), workId: l.work_id as string })),
    works: works.map((w) => ({ id: w.id as string, title: w.title as string, image: w.image_url as string })),
  };
}
