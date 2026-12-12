"use server";

import { auth } from "@clerk/nextjs/server";
import { asUser, db } from "@/lib/db";
import { ensureCurrentProfile } from "@/lib/profiles";
import { messaged, notifyAfter } from "@/lib/notify";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";
import { standingError } from "@/lib/standing";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface Person {
  userId: string;
  username: string;
  name: string;
  avatarUrl: string | null;
  role: "artist" | "collector";
}

export interface ThreadSummary {
  id: string;
  person: Person;
  lastMessage: string;
  lastMessageIsMine: boolean;
  lastMessageAt: string;
  unreadCount: number;
}

export interface SharedWork {
  id: string;
  title: string;
  imageUrl: string;
  artistName: string;
}

export interface Message {
  id: string;
  mine: boolean;
  body: string;
  sharedWork: SharedWork | null;
  createdAt: string;
}

type Row = Record<string, unknown>;

function toPerson(r: Row, prefix = ""): Person {
  const username = r[`${prefix}username`] as string;
  return {
    userId: r[`${prefix}user_id`] as string,
    username,
    name: (r[`${prefix}display_name`] as string) || username,
    avatarUrl: (r[`${prefix}avatar_url`] as string) || null,
    role: r[`${prefix}role`] === "artist" ? "artist" : "collector",
  };
}

async function me() {
  const { userId } = await auth();
  if (!userId) return null;
  await ensureCurrentProfile();
  return userId;
}

/** The signed-in person's conversations, most recent first. */
export async function listThreads(): Promise<ThreadSummary[]> {
  const userId = await me();
  if (!userId) return [];
  const [rows] = await asUser(userId, (sql) => [
    sql`select c.id, c.last_message_at,
          p.user_id, p.username, p.display_name, p.avatar_url, p.role,
          m.body as last_body, m.sender_id as last_sender, m.shared_work_id as last_work,
          (select count(*) from messages u where u.conversation_id = c.id and u.sender_id <> ${userId}
             and u.created_at > coalesce(r.last_read_at, 'epoch')) as unread
        from conversations c
        join profiles p on p.user_id = case when c.user_a = ${userId} then c.user_b else c.user_a end
        left join conversation_reads r on r.conversation_id = c.id and r.user_id = ${userId}
        left join lateral (
          select body, sender_id, shared_work_id from messages
          where conversation_id = c.id order by created_at desc limit 1
        ) m on true
        order by c.last_message_at desc
        limit 100`,
  ]);
  return (rows as Row[]).map((r) => ({
    id: r.id as string,
    person: toPerson(r),
    lastMessage: (r.last_body as string) || (r.last_work ? "Shared a work" : ""),
    lastMessageIsMine: r.last_sender === userId,
    lastMessageAt: new Date(r.last_message_at as string).toISOString(),
    unreadCount: Number(r.unread ?? 0),
  }));
}

/** Total unread messages across every conversation, for the nav badge. */
export async function unreadMessageCount(): Promise<number> {
  const { userId } = await auth();
  if (!userId) return 0;
  const [rows] = await asUser(userId, (sql) => [
    sql`select count(*)::int as n from messages m
        join conversations c on c.id = m.conversation_id
        left join conversation_reads r on r.conversation_id = c.id and r.user_id = ${userId}
        where m.sender_id <> ${userId} and m.created_at > coalesce(r.last_read_at, 'epoch')`,
  ]);
  return (rows as { n: number }[])[0]?.n ?? 0;
}

/** Messages in one conversation, oldest first. */
export async function getMessages(conversationId: string): Promise<Message[]> {
  if (!UUID.test(conversationId)) return [];
  const { userId } = await auth();
  if (!userId) return [];
  const [rows] = await asUser(userId, (sql) => [
    sql`select m.id, m.sender_id, m.body, m.created_at,
          a.id as work_id, a.title as work_title, a.image_url as work_image,
          coalesce(nullif(ap.display_name, ''), ap.username) as work_artist
        from messages m
        left join artworks a on a.id = m.shared_work_id
        left join profiles ap on ap.user_id = a.artist_id
        where m.conversation_id = ${conversationId}
        order by m.created_at
        limit 500`,
  ]);
  return (rows as Row[]).map((r) => ({
    id: r.id as string,
    mine: r.sender_id === userId,
    body: r.body as string,
    sharedWork: r.work_id
      ? {
          id: r.work_id as string,
          title: r.work_title as string,
          imageUrl: r.work_image as string,
          artistName: (r.work_artist as string) ?? "",
        }
      : null,
    createdAt: new Date(r.created_at as string).toISOString(),
  }));
}

export async function markRead(conversationId: string): Promise<void> {
  if (!UUID.test(conversationId)) return;
  const { userId } = await auth();
  if (!userId) return;
  await asUser(userId, (sql) => [
    sql`insert into conversation_reads (conversation_id, user_id, last_read_at)
        values (${conversationId}, ${userId}, now())
        on conflict (conversation_id, user_id) do update set last_read_at = now()`,
  ]).catch(() => {});
}

export async function sendMessage(
  conversationId: string,
  text: string,
  sharedWorkId?: string
): Promise<{ ok: true; message: Message } | { ok: false; error: string }> {
  const body = text.trim();
  if (!body && !sharedWorkId) return { ok: false, error: "Write a message first." };
  if (body.length > 2000) return { ok: false, error: "Keep messages under 2,000 characters." };
  if (!UUID.test(conversationId) || (sharedWorkId && !UUID.test(sharedWorkId)))
    return { ok: false, error: "That conversation doesn't exist." };
  const userId = await me();
  if (!userId) return { ok: false, error: "Sign in to send messages." };
  {
    const blocked = await standingError(userId, "talk");
    if (blocked) return { ok: false, error: blocked };
  }
  if (!(await allow(userId, "message"))) return { ok: false, error: SLOW_DOWN };
  {
    const [b] = (await db()`select conversation_blocked(${conversationId}) as blocked`) as Row[];
    if (b?.blocked) return { ok: false, error: "You can't message this person." };
  }
  try {
    const [rows] = await asUser(userId, (sql) => [
      sql`insert into messages (conversation_id, sender_id, body, shared_work_id)
          values (${conversationId}, ${userId}, ${body}, ${sharedWorkId ?? null})
          returning id, created_at`,
      sql`update conversations set last_message_at = now() where id = ${conversationId}`,
      sql`insert into conversation_reads (conversation_id, user_id, last_read_at)
          values (${conversationId}, ${userId}, now())
          on conflict (conversation_id, user_id) do update set last_read_at = now()`,
    ]);
    const row = (rows as Row[])[0];
    notifyAfter(() => messaged(conversationId, userId));
    const all = sharedWorkId ? await getMessages(conversationId) : null;
    return {
      ok: true,
      message: all?.find((m) => m.id === row.id) ?? {
        id: row.id as string,
        mine: true,
        body,
        sharedWork: null,
        createdAt: new Date(row.created_at as string).toISOString(),
      },
    };
  } catch {
    return { ok: false, error: "Couldn't send. You can only message people in your conversations." };
  }
}

/** Finds or starts the conversation with someone, by username. */
export async function openConversation(
  username: string
): Promise<{ ok: true; thread: ThreadSummary } | { ok: false; error: string }> {
  const userId = await me();
  if (!userId) return { ok: false, error: "Sign in to send messages." };
  {
    const blocked = await standingError(userId, "talk");
    if (blocked) return { ok: false, error: blocked };
  }
  if (!(await allow(userId, "conversation"))) return { ok: false, error: SLOW_DOWN };
  const handle = username.trim().replace(/^@/, "").toLowerCase();
  const [person] = (await db()`select user_id, username, display_name, avatar_url, role from profiles
                              where username = ${handle} and can_make(user_id) and not blocked_between(user_id, ${userId})`) as Row[];
  if (!person)
    return {
      ok: false,
      error: /^[a-z0-9_.]+$/.test(handle)
        ? `No one on ArtSpace has the username @${handle}.`
        : `${username.trim()} isn't on ArtSpace yet, so you can't message them here.`,
    };
  if (person.user_id === userId) return { ok: false, error: "That's you. Pick someone else to message." };
  const [a, b] = [userId, person.user_id as string].sort();
  const [, found] = await asUser(userId, (sql) => [
    sql`insert into conversations (user_a, user_b) values (${a}, ${b}) on conflict (user_a, user_b) do nothing`,
    sql`select id, last_message_at from conversations where user_a = ${a} and user_b = ${b}`,
  ]);
  const c = (found as Row[])[0];
  if (!c) return { ok: false, error: "Couldn't start the conversation." };
  const existing = (await listThreads()).find((t) => t.id === c.id);
  return {
    ok: true,
    thread: existing ?? {
      id: c.id as string,
      person: toPerson(person),
      lastMessage: "",
      lastMessageIsMine: false,
      lastMessageAt: new Date(c.last_message_at as string).toISOString(),
      unreadCount: 0,
    },
  };
}

/** People to start a conversation with, matched on username or name. */
export async function searchPeople(query: string): Promise<Person[]> {
  const { userId } = await auth();
  if (!userId) return [];
  const q = query.trim().replace(/^@/, "").toLowerCase().slice(0, 40);
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = (await db()`select user_id, username, display_name, avatar_url, role from profiles
                          where user_id <> ${userId} and role in ('artist', 'collector') and can_make(user_id)
                            and not blocked_between(user_id, ${userId})
                            and (${q} = '' or username like ${like} or lower(display_name) like ${like})
                          order by (role = 'artist') desc, username
                          limit 20`) as Row[];
  return rows.map((r) => toPerson(r));
}
