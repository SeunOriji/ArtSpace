"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { asUser } from "@/lib/db";
import { ensureCurrentProfile } from "@/lib/profiles";
import { eventCancelled, notifyAfter } from "@/lib/notify";
import { isOwnUpload } from "@/lib/uploads";
import { standingError } from "@/lib/standing";

type Result = { ok: true; id?: string } | { ok: false; error: string };

export interface EventInput {
  type: "exhibition" | "fair" | "workshop" | "talk";
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  startTime: string;
  online: boolean;
  venue: string;
  city: string;
  streamLink: string;
  /** Empty for a free event. */
  tiers: { name: string; price: number; available: number }[];
  bannerUrl: string | null;
}

const TYPES = ["exhibition", "fair", "workshop", "talk"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function refresh() {
  revalidatePath("/dashboard/events");
  revalidatePath("/collector/events");
}

/** What's wrong with the event, or null. Drafts only need a title and dates. */
function problem(e: EventInput, draft: boolean, userId: string): string | null {
  if (!TYPES.includes(e.type)) return "Choose an event type.";
  if (!e.title.trim() || e.title.trim().length > 120) return "Add a title of up to 120 characters.";
  if (e.description.length > 2000) return "Keep the description to 2,000 characters.";
  if (!DATE.test(e.startDate) || !DATE.test(e.endDate)) return "Choose start and end dates.";
  if (e.endDate < e.startDate) return "The end date can't be before the start date.";
  if (e.startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(e.startTime)) return "Choose a valid start time.";
  if (e.venue.length > 120 || e.city.length > 80) return "Shorten the venue or city.";
  if (e.tiers.length > 10) return "Use up to 10 ticket tiers.";
  for (const t of e.tiers) {
    if (!t.name.trim() || t.name.length > 60) return "Give every ticket tier a short name.";
    if (!Number.isInteger(t.price) || t.price < 0 || t.price > 100_000_000) return `Set a valid price for “${t.name}”.`;
    if (!Number.isInteger(t.available) || t.available < 1 || t.available > 100_000) return `Set how many “${t.name}” tickets are available.`;
  }
  if (e.bannerUrl && !isOwnUpload(e.bannerUrl, "events", userId)) return "That banner couldn't be used. Upload it again.";
  if (e.streamLink && (!/^https?:\/\//.test(e.streamLink) || e.streamLink.length > 300)) return "Add a valid streaming link (https://…).";
  if (draft) return null;
  if (e.endDate < new Date().toISOString().slice(0, 10)) return "That event has already ended.";
  if (e.online ? !e.streamLink : !e.venue.trim()) return e.online ? "Add the streaming link." : "Add a venue.";
  return null;
}

/** Lists a new event straight away, or keeps it as a draft only the host can see. */
export async function createEvent(input: EventInput, asDraft: boolean): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  const profile = await ensureCurrentProfile();
  if (profile?.role !== "artist") return { ok: false, error: "Only artists can host events." };
  {
    const blocked = await standingError(userId, "make");
    if (blocked) return { ok: false, error: blocked };
  }
  const e = { ...input, title: input.title.trim(), venue: input.venue.trim(), city: input.city.trim(), streamLink: input.streamLink.trim() };
  const error = problem(e, asDraft, userId);
  if (error) return { ok: false, error };

  const [[row]] = await asUser(userId, (sql) => [
    sql`insert into events (host_id, status, type, title, description, start_date, end_date, start_time, online,
                            venue, city, stream_link, tiers, banner_url)
        values (${userId}, ${asDraft ? "draft" : "published"}, ${e.type}, ${e.title}, ${e.description.trim()},
                ${e.startDate}, ${e.endDate}, ${e.startTime}, ${e.online}, ${e.online ? "" : e.venue},
                ${e.online ? "" : e.city}, ${e.online ? e.streamLink : null}, ${JSON.stringify(e.tiers)}::jsonb, ${e.bannerUrl})
        returning id`,
  ]);
  refresh();
  return { ok: true, id: row?.id as string };
}

/** Publishes a draft, or cancels a listed event (bookings stay so people can see it was cancelled). */
export async function setEventStatus(eventId: string, status: "published" | "cancelled"): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  if (!UUID.test(eventId)) return { ok: false, error: "That event wasn't found." };
  const from = status === "published" ? "draft" : "published";
  try {
    const [rows] = await asUser(userId, (sql) => [
      sql`update events set status = ${status}, updated_at = now()
          where id = ${eventId} and host_id = ${userId} and status = ${from} returning 1`,
    ]);
    if (!rows.length) return { ok: false, error: "That event has changed. Refresh the page." };
  } catch {
    return { ok: false, error: "Add a venue or streaming link before publishing." };
  }
  refresh();
  if (status === "cancelled") notifyAfter(() => eventCancelled(eventId));
  return { ok: true };
}

/** Deletes a draft or cancelled event of your own. */
export async function deleteEvent(eventId: string): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  if (!UUID.test(eventId)) return { ok: false, error: "That event wasn't found." };
  const [rows] = await asUser(userId, (sql) => [
    sql`delete from events where id = ${eventId} and host_id = ${userId} and status <> 'published' returning 1`,
  ]);
  if (!rows.length) return { ok: false, error: "Cancel the event before deleting it." };
  refresh();
  return { ok: true };
}

/** The streaming link of an online event, for its host and people who booked. */
export async function getStreamLink(eventId: string): Promise<string | null> {
  const { userId } = await auth();
  if (!userId || !UUID.test(eventId)) return null;
  const [[row]] = await asUser(userId, (sql) => [sql`select event_stream_link(${eventId}::uuid) as link`]);
  return (row?.link as string | null) ?? null;
}
