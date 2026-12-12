"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { asUser, db } from "@/lib/db";
import { ensureCurrentProfile } from "@/lib/profiles";
import { booked, newOrders, notifyAfter, orderChanged } from "@/lib/notify";
import { MEDIUMS, editionLabel, type Medium } from "@/lib/artworks-db";
import { PROMO_CODES, SHIPPING_PER_ITEM } from "@/lib/pricing";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";
import { standingError } from "@/lib/standing";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type OrderStatus = "awaiting_payment" | "paid" | "shipped" | "delivered" | "cancelled";

export interface OrderItemRecord {
  workId: string | null;
  title: string;
  medium: string;
  edition: string;
  imageUrl: string;
  price: number;
}

export interface OrderRecord {
  id: string;
  number: string;
  status: OrderStatus;
  buyer: { username: string; name: string };
  artist: { username: string; name: string };
  items: OrderItemRecord[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  deliveryAddress: string;
  createdAt: string;
  paidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
}

type Result = { ok: true } | { ok: false; error: string };
type Row = Record<string, unknown>;

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

function orderNumber() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return `ASP-${Array.from(randomBytes(6), (b) => alphabet[b % alphabet.length]).join("")}`;
}

function refresh() {
  revalidatePath("/collector/collection");
  revalidatePath("/dashboard/sales");
  revalidatePath("/collector/marketplace");
}

export async function getMyOrders(): Promise<{ asBuyer: OrderRecord[]; asArtist: OrderRecord[] }> {
  const { userId } = await auth();
  if (!userId) return { asBuyer: [], asArtist: [] };
  const [orders, items] = await asUser(userId, (sql) => [
    sql`select o.*, b.username as b_username, coalesce(nullif(b.display_name, ''), b.username) as b_name,
          a.username as a_username, coalesce(nullif(a.display_name, ''), a.username) as a_name
        from orders o
        join profiles b on b.user_id = o.buyer_id
        join profiles a on a.user_id = o.artist_id
        where o.buyer_id = ${userId} or o.artist_id = ${userId}
        order by o.created_at desc limit 300`,
    sql`select i.* from order_items i join orders o on o.id = i.order_id
        where o.buyer_id = ${userId} or o.artist_id = ${userId}`,
  ]);
  const byOrder = new Map<string, OrderItemRecord[]>();
  for (const i of items as Row[]) {
    const list = byOrder.get(i.order_id as string) ?? [];
    list.push({
      workId: (i.work_id as string | null) ?? null,
      title: i.title as string,
      medium: i.medium as string,
      edition: i.edition as string,
      imageUrl: i.image_url as string,
      price: Number(i.price),
    });
    byOrder.set(i.order_id as string, list);
  }
  const rows = orders as Row[];
  const bought = new Set(rows.filter((o) => o.buyer_id === userId).map((o) => o.id as string));
  const all = rows.map(
    (o): OrderRecord => ({
      id: o.id as string,
      number: o.number as string,
      status: o.status as OrderStatus,
      buyer: { username: o.b_username as string, name: o.b_name as string },
      artist: { username: o.a_username as string, name: o.a_name as string },
      items: byOrder.get(o.id as string) ?? [],
      subtotal: Number(o.subtotal),
      discount: Number(o.discount),
      shipping: Number(o.shipping),
      total: Number(o.total),
      deliveryAddress: o.delivery_address as string,
      createdAt: iso(o.created_at)!,
      paidAt: iso(o.paid_at),
      shippedAt: iso(o.shipped_at),
      deliveredAt: iso(o.delivered_at),
    })
  );
  return {
    asBuyer: all.filter((o) => bought.has(o.id)),
    asArtist: all.filter((o) => !bought.has(o.id)),
  };
}

export interface PlacedOrder {
  number: string;
  artistName: string;
  itemCount: number;
  total: number;
}

/** Turns the cart into orders, one per artist. Prices and availability come from the database, not the cart. */
export async function placeOrder(input: {
  workIds: string[];
  promoCode: string | null;
  deliveryAddress: string;
}): Promise<{ ok: true; orders: PlacedOrder[] } | { ok: false; error: string }> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in to check out." };
  {
    const blocked = await standingError(userId, "make");
    if (blocked) return { ok: false, error: blocked };
  }
  if (!(await allow(userId, "order"))) return { ok: false, error: SLOW_DOWN };
  await ensureCurrentProfile();
  const ids = Array.from(new Set(input.workIds)).filter((id) => UUID.test(id));
  if (ids.length === 0) return { ok: false, error: "Your cart has no works that can be bought yet." };
  if (ids.length > 20) return { ok: false, error: "Check out up to 20 works at a time." };
  const address = input.deliveryAddress.trim();
  if (address.length < 5 || address.length > 300) return { ok: false, error: "Add a delivery address." };
  const code = input.promoCode?.trim().toUpperCase() || null;
  const rate = code ? PROMO_CODES[code] : 0;
  if (code && rate === undefined) return { ok: false, error: "That promo code isn't valid." };

  const works = (await db().query(
    `select a.id, a.artist_id, a.title, a.medium, a.materials, a.price, a.image_url, a.status, a.for_sale, a.release_at,
            a.edition_size, a.editions_sold, coalesce(nullif(p.display_name, ''), p.username) as artist_name
     from artworks a join profiles p on p.user_id = a.artist_id
     where a.id = any($1::uuid[]) and a.hidden_at is null and can_make(a.artist_id)
       and not has_blocked(a.artist_id, $2)
       and (not a.mature or exists (select 1 from adult_confirmations where user_id = $2))`,
    [ids, userId]
  )) as Row[];
  if (works.length !== ids.length) return { ok: false, error: "Some works in your cart are no longer listed. Remove them and try again." };
  for (const w of works) {
    const left = w.edition_size === null ? 1 : Number(w.edition_size) - Number(w.editions_sold);
    if (w.status !== "published" || !w.for_sale || w.price === null || left < 1)
      return { ok: false, error: `${w.title} is no longer for sale. Remove it and try again.` };
    if (w.artist_id === userId) return { ok: false, error: `${w.title} is your own work.` };
    if (w.release_at && new Date(w.release_at as string).getTime() > Date.now())
      return { ok: false, error: `${w.title} isn't released yet. Remove it and try again once it drops.` };
  }

  const byArtist = new Map<string, Row[]>();
  for (const w of works) byArtist.set(w.artist_id as string, [...(byArtist.get(w.artist_id as string) ?? []), w]);

  const placed: PlacedOrder[] = [];
  try {
    await asUser(userId, (sql) =>
      Array.from(byArtist.entries()).flatMap(([artistId, list]) => {
        const subtotal = list.reduce((s, w) => s + Number(w.price), 0);
        const discount = Math.round(subtotal * (rate ?? 0));
        const shipping = list.length * SHIPPING_PER_ITEM;
        const total = subtotal - discount + shipping;
        const number = orderNumber();
        placed.push({ number, artistName: list[0].artist_name as string, itemCount: list.length, total });
        return [
          sql`insert into orders (number, buyer_id, artist_id, subtotal, discount, shipping, total, delivery_address)
              values (${number}, ${userId}, ${artistId}, ${subtotal}, ${discount}, ${shipping}, ${total}, ${address})`,
          ...list.map(
            (w) => sql`insert into order_items (order_id, work_id, title, medium, edition, image_url, price)
                       select id, ${w.id as string}, ${w.title as string},
                              ${(w.materials as string) || MEDIUMS[w.medium as Medium]},
                              ${editionLabel({ editionSize: w.edition_size as number | null, editionsSold: Number(w.editions_sold) })},
                              ${w.image_url as string}, ${Number(w.price)}
                       from orders where number = ${number}`
          ),
        ];
      })
    );
  } catch {
    return { ok: false, error: "Couldn't place the order. Try again." };
  }
  refresh();
  notifyAfter(() => newOrders(placed.map((p) => p.number)));
  return { ok: true, orders: placed };
}

async function guarded(text: string, id: string, failure: string): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  if (!UUID.test(id)) return { ok: false, error: "That order doesn't exist." };
  try {
    const [rows] = await asUser(userId, (sql) => [sql.query(text, [id, userId])]);
    if ((rows as Row[]).length === 0) return { ok: false, error: failure };
  } catch {
    return { ok: false, error: failure };
  }
  refresh();
  notifyAfter(() => orderChanged(id, userId));
  return { ok: true };
}

/**
 * The artist confirms the buyer's payment reached them. That counts the editions as sold, so it fails
 * if another buyer's payment already took the last one.
 */
export async function confirmPayment(orderId: string): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  if (!UUID.test(orderId)) return { ok: false, error: "That order doesn't exist." };
  const sql = db();
  // Runs as the owner because artists can't change editions_sold themselves; the artist is checked by hand.
  const [paid] = await sql.transaction([
    sql`update orders set status = 'paid', paid_at = now()
        where id = ${orderId} and artist_id = ${userId} and status = 'awaiting_payment'
          and not exists (
            select 1 from order_items i join artworks a on a.id = i.work_id
            where i.order_id = ${orderId}
              and (a.status = 'sold' or (a.edition_size is not null and a.editions_sold >= a.edition_size))
          )
        returning id`,
    sql`update artworks a
        set editions_sold = a.editions_sold + 1,
            status = case when a.edition_size is null or a.editions_sold + 1 >= a.edition_size then 'sold' else a.status end,
            updated_at = now()
        from order_items i
        where i.order_id = ${orderId} and i.work_id = a.id
          and exists (select 1 from orders o where o.id = ${orderId} and o.status = 'paid' and o.paid_at = now())`,
  ]);
  if ((paid as Row[]).length === 0) {
    return {
      ok: false,
      error: "Couldn't confirm it. The order may already be confirmed, or a work in it has sold to someone else.",
    };
  }
  refresh();
  revalidatePath("/dashboard/portfolio");
  notifyAfter(() => orderChanged(orderId, userId));
  return { ok: true };
}

export async function markShipped(orderId: string): Promise<Result> {
  return guarded(
    `update orders set status = 'shipped', shipped_at = now()
     where id = $1 and artist_id = $2 and status = 'paid' returning id`,
    orderId,
    "Only paid orders can be marked as shipped."
  );
}

export async function confirmDelivery(orderId: string): Promise<Result> {
  return guarded(
    `update orders set status = 'delivered', delivered_at = now()
     where id = $1 and buyer_id = $2 and status = 'shipped' returning id`,
    orderId,
    "Only shipped orders can be confirmed as delivered."
  );
}

/** Either side can cancel before payment is confirmed. */
export async function cancelOrder(orderId: string): Promise<Result> {
  return guarded(
    `update orders set status = 'cancelled', cancelled_at = now()
     where id = $1 and $2 in (buyer_id, artist_id) and status = 'awaiting_payment' returning id`,
    orderId,
    "This order can't be cancelled now."
  );
}

// Event bookings ------------------------------------------------------------

export async function getMyBookings(): Promise<Record<string, { quantity: number; tier: string; bookedAt: string }>> {
  const { userId } = await auth();
  if (!userId) return {};
  const [rows] = await asUser(userId, (sql) => [sql`select event_id, quantity, tier, created_at from event_bookings`]);
  return Object.fromEntries(
    (rows as Row[]).map((r) => [r.event_id as string, { quantity: Number(r.quantity), tier: (r.tier as string) ?? "", bookedAt: iso(r.created_at)! }])
  );
}

export async function bookEvent(eventId: string, quantity: number, tier = ""): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in to book." };
  {
    const blocked = await standingError(userId, "make");
    if (blocked) return { ok: false, error: blocked };
  }
  if (!(await allow(userId, "booking"))) return { ok: false, error: SLOW_DOWN };
  await ensureCurrentProfile();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(eventId)) {
    return { ok: false, error: "That event doesn't exist." };
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) return { ok: false, error: "Book 1 to 10 places." };
  const [event] = (await db()`
    select e.host_id, e.tiers, event_places_taken(e.id) as taken,
           (select quantity from event_bookings b where b.event_id = e.id and b.user_id = ${userId}) as mine
    from events e where e.id = ${eventId} and e.status = 'published' and e.end_date >= current_date
      and not has_blocked(e.host_id, ${userId})`) as Row[];
  if (!event) return { ok: false, error: "That event isn't taking bookings." };
  if (event.host_id === userId) return { ok: false, error: "You're hosting this event." };
  const tiers = (event.tiers as { name: string; available: number }[]) ?? [];
  if (tiers.length && !tiers.some((t) => t.name === tier)) return { ok: false, error: "Choose a ticket type." };
  if (!tiers.length) tier = "";
  if (tiers.length) {
    const left = tiers.reduce((n, t) => n + Number(t.available), 0) - Number(event.taken) + Number(event.mine ?? 0);
    if (quantity > left) return { ok: false, error: left > 0 ? `Only ${left} left.` : "This event is full." };
  }
  await asUser(userId, (sql) => [
    sql`insert into event_bookings (user_id, event_id, quantity, tier) values (${userId}, ${eventId}, ${quantity}, ${tier})
        on conflict (user_id, event_id) do update set quantity = excluded.quantity, tier = excluded.tier`,
  ]);
  notifyAfter(() => booked(eventId, userId));
  return { ok: true };
}

export async function cancelBooking(eventId: string): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  await asUser(userId, (sql) => [sql`delete from event_bookings where user_id = ${userId} and event_id = ${eventId}`]);
  return { ok: true };
}
