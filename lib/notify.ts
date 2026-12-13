import "server-only";
import { after } from "next/server";
import { db } from "@/lib/db";
import { queueEmail, sendQueued } from "@/lib/email";
import { formatNaira } from "@/lib/utils";
import { APPEAL_DAYS, CATEGORY_LABEL, CATEGORY_TERMS, type AccountAction, type ReportCategory } from "@/lib/moderation";

/**
 * The emails ArtSpace sends, one function per thing that happened. Each loads what it needs as
 * the owner (the person acting can't read the other side's settings or email), queues the email,
 * and returns the queued ids.
 *
 * Call them through `notifyAfter`, so the email goes out after the response and a failure never
 * breaks the action that triggered it.
 */

type Row = Record<string, unknown>;
type Ids = (string | null)[];

const ARTIST_SETTINGS = "/dashboard/settings";
const COLLECTOR_SETTINGS = "/collector/settings";

/** Runs a notice after the response is sent, then sends what it queued. Never throws. */
export function notifyAfter(job: () => Promise<Ids | string | null>) {
  const run = async () => {
    try {
      const out = await job();
      const ids = (Array.isArray(out) ? out : [out]).filter((x): x is string => !!x);
      if (ids.length) await sendQueued(ids);
    } catch (err) {
      console.error("[email] notice failed", err);
    }
  };
  try {
    after(run);
  } catch {
    // Not inside a request (a script or a test): just run it.
    void run();
  }
}

async function nameOf(userId: string): Promise<string> {
  const [r] = (await db()`select coalesce(nullif(display_name, ''), username, 'Someone') as name
                          from profiles where user_id = ${userId}`) as Row[];
  return (r?.name as string) ?? "Someone";
}

async function roleOf(userId: string): Promise<string | null> {
  const [r] = (await db()`select role from profiles where user_id = ${userId}`) as Row[];
  return (r?.role as string) ?? null;
}

const settingsFor = async (userId: string) => ((await roleOf(userId)) === "artist" ? ARTIST_SETTINGS : COLLECTOR_SETTINGS);

// Orders ----------------------------------------------------------------------

async function orderRow(orderId: string) {
  const [o] = (await db()`
    select o.id, o.number, o.total, o.status, o.buyer_id, o.artist_id,
           (select i.title from order_items i where i.order_id = o.id order by i.title limit 1) as title,
           (select count(*) from order_items i where i.order_id = o.id) as n
    from orders o where o.id = ${orderId}`) as Row[];
  return o ?? null;
}

const itemsLabel = (o: Row) => (Number(o.n) > 1 ? `${o.title} and ${Number(o.n) - 1} more` : (o.title as string));

/** A collector placed orders; tell each artist. */
export async function newOrders(numbers: string[]): Promise<Ids> {
  const rows = (await db()`select id from orders where number = any(${numbers})`) as Row[];
  const out: Ids = [];
  for (const { id } of rows) {
    const o = await orderRow(id as string);
    if (!o) continue;
    const buyer = await nameOf(o.buyer_id as string);
    out.push(
      await queueEmail(o.artist_id as string, "order-new", `order-new:${o.id}`, {
        subject: `New order ${o.number}: ${itemsLabel(o)}`,
        heading: `${buyer} ordered ${itemsLabel(o)}`,
        paragraphs: [
          `Order ${o.number} comes to ${formatNaira(Number(o.total))}, including delivery.`,
          "Once their payment reaches you, confirm it on your Sales page. The work is held for them until then.",
        ],
        action: { label: "Open your sales", href: "/dashboard/sales" },
        setting: "sales",
        settingsHref: ARTIST_SETTINGS,
      })
    );
  }
  return out;
}

/** An order moved on: paid or shipped (tell the buyer), delivered (tell the artist), cancelled (tell the other side). */
export async function orderChanged(orderId: string, by: string): Promise<Ids> {
  const o = await orderRow(orderId);
  if (!o) return [];
  const key = `order-${o.status}:${o.id}`;
  const label = itemsLabel(o);
  switch (o.status) {
    case "paid":
      return [
        await queueEmail(o.buyer_id as string, "order-paid", key, {
          subject: `Payment confirmed for order ${o.number}`,
          heading: "Your payment was received",
          paragraphs: [
            `${await nameOf(o.artist_id as string)} confirmed your payment for ${label} (order ${o.number}).`,
            "They'll pack it and let you know when it ships.",
          ],
          action: { label: "View your collection", href: "/collector/collection" },
        }),
      ];
    case "shipped":
      return [
        await queueEmail(o.buyer_id as string, "order-shipped", key, {
          subject: `Order ${o.number} has shipped`,
          heading: `${label} is on its way`,
          paragraphs: [
            `${await nameOf(o.artist_id as string)} shipped order ${o.number}.`,
            "When it arrives, confirm delivery so the artist knows it reached you safely.",
          ],
          action: { label: "Confirm when it arrives", href: "/collector/collection" },
        }),
      ];
    case "delivered":
      return [
        await queueEmail(o.artist_id as string, "order-delivered", key, {
          subject: `Order ${o.number} was delivered`,
          heading: `${await nameOf(o.buyer_id as string)} received ${label}`,
          paragraphs: [`They confirmed order ${o.number} arrived.`],
          action: { label: "Open your sales", href: "/dashboard/sales" },
          setting: "sales",
          settingsHref: ARTIST_SETTINGS,
        }),
      ];
    case "cancelled": {
      const other = by === o.buyer_id ? (o.artist_id as string) : (o.buyer_id as string);
      const toArtist = other === o.artist_id;
      return [
        await queueEmail(other, "order-cancelled", key, {
          subject: `Order ${o.number} was cancelled`,
          heading: `Order ${o.number} was cancelled`,
          paragraphs: [
            `${await nameOf(by)} cancelled the order for ${label} before payment was confirmed.`,
            toArtist ? "The work is available to other buyers again." : "No payment was taken through ArtSpace.",
          ],
          action: toArtist
            ? { label: "Open your sales", href: "/dashboard/sales" }
            : { label: "Keep browsing", href: "/collector/marketplace" },
        }),
      ];
    }
    default:
      return [];
  }
}

// Commissions -----------------------------------------------------------------

async function commissionRow(id: string) {
  const [k] = (await db()`select id, title, status, stage, artist_id, collector_id, quote, budget_min, budget_max
                          from commissions where id = ${id}`) as Row[];
  return k ?? null;
}

/** A collector asked an artist for a commission. */
export async function commissionRequested(id: string, collectorId: string): Promise<Ids> {
  const c = await commissionRow(id);
  if (!c) return [];
  const budget =
    c.budget_min || c.budget_max
      ? `Their budget is ${[c.budget_min, c.budget_max].filter(Boolean).map((n) => formatNaira(Number(n))).join(" to ")}.`
      : "They didn't give a budget.";
  return [
    await queueEmail(c.artist_id as string, "commission-request", `commission-request:${c.id}`, {
      subject: `Commission request: ${c.title}`,
      heading: `${await nameOf(collectorId)} would like a commission`,
      paragraphs: [`“${c.title}”. ${budget}`, "Read the brief and send a quote, or decline it, from your commissions."],
      action: { label: "Read the request", href: "/dashboard/commissions" },
      setting: "commissions",
      settingsHref: ARTIST_SETTINGS,
    }),
  ];
}

/** Something changed on a commission; tell whoever didn't do it. */
export async function commissionChanged(id: string, by: string, what: "quoted" | "declined" | "accepted" | "quote-declined" | "withdrawn" | "stage"): Promise<Ids> {
  const c = await commissionRow(id);
  if (!c) return [];
  const actor = await nameOf(by);
  const toCollector = by === c.artist_id;
  const to = (toCollector ? c.collector_id : c.artist_id) as string;
  const href = toCollector ? "/collector/commissions" : "/dashboard/commissions";
  const settingsHref = toCollector ? COLLECTOR_SETTINGS : ARTIST_SETTINGS;
  const quote = c.quote as { total?: number } | null;
  // Each step only emails once; a re-sent quote gets a new key from its time.
  const stamp = what === "quoted" ? `:${Date.now()}` : what === "stage" ? `:${c.status}-${c.stage}` : "";
  const base = { setting: "commissions" as const, settingsHref, action: { label: "Open the commission", href } };

  const content = {
    quoted: {
      subject: `${actor} sent a quote for ${c.title}`,
      heading: `Your quote from ${actor} is ready`,
      paragraphs: [
        `${actor} quoted ${quote?.total ? formatNaira(Number(quote.total)) : "a price"} for “${c.title}”.`,
        "Look over the price, deposit, milestones and delivery date, then accept or decline it.",
      ],
    },
    declined: {
      subject: `${actor} can't take on ${c.title}`,
      heading: `${actor} declined your request`,
      paragraphs: [`${actor} isn't able to take on “${c.title}” right now. You can ask another artist.`],
    },
    accepted: {
      subject: `${actor} accepted your quote for ${c.title}`,
      heading: "Your quote was accepted",
      paragraphs: [`${actor} accepted your quote for “${c.title}”. Confirm their deposit when it reaches you to start the work.`],
    },
    "quote-declined": {
      subject: `${actor} declined your quote for ${c.title}`,
      heading: "Your quote was declined",
      paragraphs: [`${actor} decided not to go ahead with “${c.title}”.`],
    },
    withdrawn: {
      subject: `${actor} withdrew ${c.title}`,
      heading: "A commission request was withdrawn",
      paragraphs: [`${actor} withdrew their request for “${c.title}”.`],
    },
    stage: {
      subject:
        c.status === "completed" ? `${c.title} is complete` : `Next step on ${c.title}`,
      heading: c.status === "completed" ? "Commission complete" : `${actor} moved “${c.title}” on`,
      paragraphs: [
        c.status === "completed"
          ? `${actor} approved the finished work. “${c.title}” is complete.`
          : [
              `${actor} confirmed your deposit. The sketch comes next.`,
              `${actor} approved the sketch. The finished work comes next.`,
              `${actor} finished the work. Look it over and approve it when you're happy.`,
            ][Math.min(Number(c.stage) - 1, 2)] ?? `${actor} completed a step.`,
      ],
    },
  }[what];

  return [await queueEmail(to, `commission-${what}`, `commission-${what}:${c.id}${stamp}`, { ...base, ...content })];
}

// Comments --------------------------------------------------------------------

export async function commented(workId: string, authorId: string): Promise<Ids> {
  const [w] = (await db()`
    select a.artist_id, a.title, c.id as comment_id, c.body
    from artworks a join work_comments c on c.work_id = a.id
    where a.id = ${workId} and c.author_id = ${authorId}
    order by c.created_at desc limit 1`) as Row[];
  if (!w || w.artist_id === authorId) return [];
  return [
    await queueEmail(w.artist_id as string, "comment", `comment:${w.comment_id}`, {
      subject: `${await nameOf(authorId)} commented on ${w.title}`,
      heading: `New comment on ${w.title}`,
      paragraphs: [`${await nameOf(authorId)} wrote: “${String(w.body).slice(0, 300)}”`],
      action: { label: "Reply", href: `/works/${workId}` },
      setting: "comments",
      settingsHref: ARTIST_SETTINGS,
    }),
  ];
}

// Messages --------------------------------------------------------------------

/**
 * Someone got a message. Emails at most once an hour per conversation, and only while they
 * haven't read it, so a back-and-forth chat doesn't fill their inbox.
 */
export async function messaged(conversationId: string, senderId: string): Promise<Ids> {
  const [c] = (await db()`
    select case when user_a = ${senderId} then user_b else user_a end as to_id,
           (select body from messages m where m.conversation_id = c.id and m.sender_id = ${senderId}
            order by created_at desc limit 1) as body
    from conversations c where c.id = ${conversationId} and ${senderId} in (user_a, user_b)`) as Row[];
  if (!c) return [];
  const to = c.to_id as string;
  const [recent] = (await db()`
    select 1 from email_outbox where user_id = ${to} and kind = 'message'
      and dedupe_key like ${`message:${conversationId}:%`} and created_at > now() - interval '1 hour'`) as Row[];
  if (recent) return [];
  const sender = await nameOf(senderId);
  const area = (await roleOf(to)) === "artist" ? "/dashboard/messages" : "/collector/messages";
  const body = String(c.body ?? "").trim();
  return [
    await queueEmail(to, "message", `message:${conversationId}:${Date.now()}`, {
      subject: `New message from ${sender}`,
      heading: `${sender} sent you a message`,
      paragraphs: [body ? `“${body.slice(0, 300)}${body.length > 300 ? "…" : ""}”` : "They shared a work with you."],
      action: { label: "Reply", href: area },
      setting: "messages",
      settingsHref: await settingsFor(to),
    }),
  ];
}

// Events ----------------------------------------------------------------------

async function eventRow(eventId: string) {
  const [e] = (await db()`select id, title, host_id, start_date, start_time, online, venue, city
                          from events where id = ${eventId}`) as Row[];
  return e ?? null;
}

const when = (e: Row) => {
  const d = new Date(e.start_date as string);
  const date = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return e.start_time ? `${date} at ${e.start_time}` : date;
};
const where = (e: Row) => (e.online ? "Online. The link is on the event page once you've booked." : [e.venue, e.city].filter(Boolean).join(", "));

/** Someone booked an event: confirm to them, and tell the host. */
export async function booked(eventId: string, userId: string): Promise<Ids> {
  const e = await eventRow(eventId);
  const [b] = (await db()`select quantity, tier, created_at from event_bookings
                          where event_id = ${eventId} and user_id = ${userId}`) as Row[];
  if (!e || !b) return [];
  const places = `${b.quantity} ${Number(b.quantity) === 1 ? "place" : "places"}${b.tier ? ` (${b.tier})` : ""}`;
  const stamp = new Date(b.created_at as string).getTime();
  const guest = await nameOf(userId);
  return [
    await queueEmail(userId, "booking", `booking:${eventId}:${userId}:${b.quantity}:${b.tier}:${stamp}`, {
      subject: `You're booked: ${e.title}`,
      heading: `You're booked for ${e.title}`,
      paragraphs: [`${places}. ${when(e)}.`, where(e)].filter(Boolean),
      action: { label: "View the event", href: "/collector/events" },
    }),
    await queueEmail(e.host_id as string, "booking-host", `booking-host:${eventId}:${userId}:${b.quantity}:${b.tier}:${stamp}`, {
      subject: `${guest} booked ${e.title}`,
      heading: `New booking for ${e.title}`,
      paragraphs: [`${guest} booked ${places}.`],
      action: { label: "See your events", href: "/dashboard/events" },
      setting: "events",
      settingsHref: ARTIST_SETTINGS,
    }),
  ];
}

/** The host cancelled an event: tell everyone who booked. */
export async function eventCancelled(eventId: string): Promise<Ids> {
  const e = await eventRow(eventId);
  if (!e) return [];
  const host = await nameOf(e.host_id as string);
  const guests = (await db()`select user_id from event_bookings where event_id = ${eventId}`) as Row[];
  const out: Ids = [];
  for (const g of guests) {
    out.push(
      await queueEmail(g.user_id as string, "event-cancelled", `event-cancelled:${eventId}:${g.user_id}`, {
        subject: `Cancelled: ${e.title}`,
        heading: `${e.title} has been cancelled`,
        paragraphs: [
          `${host} cancelled ${e.title}, which was planned for ${when(e)}.`,
          "Your booking no longer stands. If you paid the host directly, contact them about a refund.",
        ],
        action: { label: "Find other events", href: "/collector/events" },
      })
    );
  }
  return out;
}

// Verification ----------------------------------------------------------------

export async function verificationDecided(artistId: string, verified: boolean, note: string): Promise<Ids> {
  const [r] = (await db()`select reviewed_at from verification_requests where user_id = ${artistId}`) as Row[];
  const stamp = r?.reviewed_at ? new Date(r.reviewed_at as string).getTime() : Date.now();
  return [
    await queueEmail(artistId, "verification", `verification:${artistId}:${stamp}`, {
      subject: verified ? "You're verified on ArtSpace" : "About your verification request",
      heading: verified ? "You're now a verified artist" : "We couldn't verify you yet",
      paragraphs: verified
        ? ["Your public profile now shows the Verified artist badge, and your events are listed as verified, so collectors know your work is really yours."]
        : [
            note ? `Our reviewer's note: “${note}”` : "Our reviewer couldn't confirm your documents.",
            "You can update your documents and send them again.",
          ],
      action: { label: verified ? "See your profile" : "Update your documents", href: verified ? "/dashboard" : "/dashboard/verification" },
    }),
  ];
}

// Reminders -------------------------------------------------------------------

/**
 * Timed drops that have been released: email everyone who asked for a reminder, once.
 * Run by the email schedule every 15 minutes, so a reminder arrives within about half an hour.
 */
export async function queueDueReminders(): Promise<number> {
  const sql = db();
  // Claim the due reminders first, so two runs can't both send them.
  const due = (await sql`
    update drop_reminders r set notified_at = now()
    from artworks a
    where a.id = r.work_id and r.notified_at is null and a.release_at <= now() and a.status = 'published'
    returning r.user_id, r.work_id, a.title, a.artist_id, a.edition_size, a.editions_sold`) as Row[];
  for (const r of due) {
    const artist = await nameOf(r.artist_id as string);
    const left = Number(r.edition_size) - Number(r.editions_sold);
    await queueEmail(r.user_id as string, "drop-live", `drop-live:${r.work_id}:${r.user_id}`, {
      subject: `${r.title} is out now`,
      heading: `${r.title} by ${artist} is out`,
      paragraphs: [
        `The drop you asked about is on sale now. ${left > 0 ? `${left} of ${r.edition_size} editions are left.` : "Every edition has already been claimed."}`,
      ],
      action: { label: "See the drop", href: `/works/${r.work_id}` },
    });
  }
  return due.length;
}

// Following -------------------------------------------------------------------

/** Someone followed an artist. Only the first time, so unfollowing and following again doesn't email twice. */
export async function followed(artistId: string, followerId: string): Promise<Ids> {
  const [p] = (await db()`select username from profiles where user_id = ${followerId}`) as Row[];
  const name = await nameOf(followerId);
  return [
    await queueEmail(artistId, "follow", `follow:${artistId}:${followerId}`, {
      subject: `${name} followed you on ArtSpace`,
      heading: `${name} is following you`,
      paragraphs: ["They'll see your new works on their Discover page, and can get an email when you publish one."],
      action: { label: "See their profile", href: `/u/${p?.username ?? ""}` },
      setting: "follows",
      settingsHref: ARTIST_SETTINGS,
    }),
  ];
}

/** An artist published a work for the first time: tell their followers. */
export async function workPublished(workId: string): Promise<Ids> {
  const [w] = (await db()`select id, title, artist_id, published_at from artworks where id = ${workId} and status <> 'draft'`) as Row[];
  if (!w) return [];
  const artist = await nameOf(w.artist_id as string);
  const followers = (await db()`select follower_id from follows where artist_id = ${w.artist_id as string}
                                order by created_at limit 2000`) as Row[];
  const out: Ids = [];
  for (const f of followers) {
    const to = f.follower_id as string;
    out.push(
      await queueEmail(to, "new-work", `new-work:${workId}:${to}`, {
        subject: `New from ${artist}: ${w.title}`,
        heading: `${artist} published ${w.title}`,
        paragraphs: [`A new work from ${artist}, an artist you follow on ArtSpace.`],
        action: { label: "See the work", href: `/works/${workId}` },
        setting: "follows",
        settingsHref: await settingsFor(to),
      })
    );
  }
  return out;
}

// Moderation ------------------------------------------------------------------
// These are legal notices, so they have no `setting`: turning off emails doesn't turn them off.

const WHAT: Record<string, string> = {
  work: "an artwork of yours",
  comment: "a comment of yours",
  post: "a post of yours",
  message: "a message you sent",
  profile: "your profile",
  copyright: "content of yours",
};

/** Tells the person who made a report what came of it (Terms 4.7). Says nothing private about the other person. */
export async function reportDecided(reportId: string): Promise<Ids> {
  const [r] = (await db()`select reporter_id, status from reports where id = ${reportId}`) as Row[];
  if (!r?.reporter_id) return [];
  const actioned = r.status === "actioned";
  return [
    await queueEmail(r.reporter_id as string, "report-outcome", `report-outcome:${reportId}`, {
      subject: "About your report",
      heading: actioned ? "We took action on your report" : "We reviewed your report",
      paragraphs: actioned
        ? ["Thank you for telling us. A reviewer looked at what you reported and found that it broke our Terms, and we've acted on it. We can't share details about the other person."]
        : ["Thank you for telling us. A reviewer looked at what you reported and didn't find a breach of our Terms. If you think we got it wrong, you can send a new report with more detail."],
    }),
  ];
}

/**
 * The written notice (Terms 13.6): which rule, what it was about, what we did, how to appeal and by when.
 * `reportId` keeps one notice per decision.
 */
export async function accountActioned(input: {
  userId: string;
  reportId: string;
  kind: string;
  category: ReportCategory;
  contentRemoved: boolean;
  markedMature?: boolean;
  action: AccountAction | null;
  days: number | null;
  note: string;
  copyrightStrike: boolean;
}): Promise<Ids> {
  const { action, days } = input;
  const done: string[] = [];
  if (input.contentRemoved) done.push(`We removed ${WHAT[input.kind] ?? "content of yours"}.`);
  if (input.markedMature) {
    done.push(`We marked ${WHAT[input.kind] ?? "your content"} as Mature Content. Only people who confirmed they are 18 or older can see it now.`);
    if (!action) done.push("This is a warning. Please mark Mature work yourself when you upload it (Terms 5.3). Repeated failures count as violations under Section 13.4.");
  }
  if (action === "limited") done.push(`You can't comment or message for ${days} days.`);
  if (action === "suspended") done.push(`Your account is suspended for ${days} days. You can't post, list, sell or message, and your work is hidden until it ends.`);
  if (action === "removed") done.push("Your account has been removed permanently, and you can't sign in.");
  if (input.copyrightStrike && !action) done.push("This counts as a copyright notice against your account. Three in 12 months means the account is removed.");
  if (input.copyrightStrike) done.push("If you believe it was removed by mistake, you can also send a counter-notice at /counter-notice within 14 days.");

  const appealBy = new Date(Date.now() + APPEAL_DAYS * 864e5);
  return [
    await queueEmail(input.userId, "moderation-notice", `moderation-notice:${input.reportId}`, {
      subject: "A decision about your ArtSpace account",
      heading: "We acted on a report about your account",
      paragraphs: [
        `Rule: ${CATEGORY_TERMS[input.category]} of the Terms and Conditions (${CATEGORY_LABEL[input.category].toLowerCase()}).`,
        `What it was about: ${WHAT[input.kind] ?? "your account"}.`,
        ...(input.note ? [`The reviewer wrote: “${input.note}”`] : []),
        ...done,
        `If you think this is a mistake, you can appeal once, by ${appealBy.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}, which is ${APPEAL_DAYS} days from this notice. Sign in and use the appeal form. If your account was removed and you can't sign in, write to the appeals address on the Contact page. A different reviewer will decide, within 10 business days.`,
      ],
      action: { label: "Appeal this decision", href: "/appeal" },
    }),
  ];
}

/** Tells someone how their appeal came out (Terms 13.8). Sent even if they've switched notices off. */
export async function appealDecided(appealId: string): Promise<Ids> {
  const [a] = (await db()`select user_id, status, decision_note from appeals where id = ${appealId}`) as Record<string, unknown>[];
  if (!a || a.status === "open") return [];
  const upheld = a.status === "upheld";
  return [
    await queueEmail(a.user_id as string, "appeal-decided", `appeal-decided:${appealId}`, {
      subject: upheld ? "Your appeal succeeded" : "A decision on your appeal",
      heading: upheld ? "We reversed the decision" : "We reviewed your appeal",
      paragraphs: [
        upheld
          ? "A different reviewer looked at your appeal and reversed the decision. The violation no longer counts against you, and anything we hid is visible again."
          : "A different reviewer looked at your appeal and the original decision stands. This is final on ArtSpace, and it doesn't affect any legal rights you have.",
        `The reviewer wrote: “${a.decision_note as string}”`,
      ],
      action: { label: "Open ArtSpace", href: "/" },
    }),
  ];
}

/** An artist's account was removed and their open orders were cancelled (Terms 13.3). Tells each buyer. */
export async function ordersCancelledForRemoval(orderIds: string[]): Promise<Ids> {
  const out: Ids = [];
  for (const id of orderIds) {
    const o = await orderRow(id);
    if (!o) continue;
    out.push(
      await queueEmail(o.buyer_id as string, "order-removed", `order-removed:${o.id}`, {
        subject: `Order ${o.number} was cancelled`,
        heading: `Order ${o.number} was cancelled`,
        paragraphs: [
          `We cancelled your order for ${itemsLabel(o)} because the artist's account was removed from ArtSpace for breaking our rules.`,
          "ArtSpace doesn't take payment for orders yet. If you already paid the artist directly, write to us through the Contact page and we'll help you get your money back.",
        ],
        action: { label: "Keep browsing", href: "/collector/marketplace" },
      })
    );
  }
  return out;
}
