import "server-only";
import { asViewer } from "@/lib/db";
import type { CityKey, EventItem, EventStatus, TicketTier } from "@/lib/events";

type Row = Record<string, unknown>;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const dateOnly = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

function cityKey(online: boolean, city: string): CityKey {
  if (online) return "online";
  const c = city.toLowerCase();
  if (c.includes("lagos")) return "lagos";
  if (c.includes("accra")) return "accra";
  if (c.includes("nairobi")) return "nairobi";
  return "elsewhere";
}

function timeLabel(t: string) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

function toEvent(r: Row, viewerId: string | null, today: string): EventItem {
  const start = dateOnly(r.start_date);
  const end = dateOnly(r.end_date);
  const [, sm, sd] = start.split("-").map(Number);
  const [, em, ed] = end.split("-").map(Number);
  const tiers = ((r.tiers as TicketTier[]) ?? []).filter((t) => t && typeof t.price === "number");
  const online = r.online as boolean;
  const city = (r.city as string) ?? "";
  const inAWeek = new Date(Date.parse(today) + 7 * 86_400_000).toISOString().slice(0, 10);
  const price = tiers.length ? Math.min(...tiers.map((t) => t.price)) : null;
  const type = r.type as EventItem["type"];
  return {
    id: r.id as string,
    startDate: start,
    day: String(sd).padStart(2, "0"),
    month: MONTHS[sm - 1],
    dateLabel: start === end ? undefined : `${MONTHS[sm - 1]} ${sd} – ${MONTHS[em - 1]} ${ed}`,
    time: timeLabel(r.start_time as string) + (online && r.start_time ? " WAT" : ""),
    title: r.title as string,
    venue: online ? "Online" : [r.venue as string, city].filter(Boolean).join(" · "),
    city: cityKey(online, city),
    type: online ? "virtual" : type,
    badge: online ? "virtual" : r.host_verified ? "verified" : "community",
    price,
    tiers,
    cta: price === null ? "RSVP" : type === "workshop" ? "Book" : "Tickets",
    description: r.description as string,
    isThisWeek: start <= inAWeek && end >= today,
    bannerUrl: (r.banner_url as string | null) ?? null,
    hostName: (r.display_name as string) || (r.username as string),
    hostUsername: r.username as string,
    status: r.status as EventStatus,
    own: r.host_id === viewerId,
    taken: Number(r.taken ?? 0),
    capacity: tiers.length ? tiers.reduce((n, t) => n + t.available, 0) : null,
  };
}

const COLUMNS = `e.id, e.host_id, e.status, e.type, e.title, e.description, e.start_date, e.end_date, e.start_time,
  e.online, e.venue, e.city, e.tiers, e.banner_url, p.username, p.display_name,
  is_verified(e.host_id) as host_verified,
  event_places_taken(e.id) as taken`;

/** Published events that haven't ended, soonest first, and the viewer's own events of any status. */
export async function getEvents(viewerId: string | null): Promise<{ upcoming: EventItem[]; mine: EventItem[] }> {
  const today = new Date().toISOString().slice(0, 10);
  const [upcoming, mine] = await asViewer(viewerId, (sql) => [
    sql.query(
      `select ${COLUMNS} from events e join profiles p on p.user_id = e.host_id
       where e.status = 'published' and e.end_date >= $1::date order by e.start_date, e.start_time limit 200`,
      [today]
    ),
    sql.query(
      `select ${COLUMNS} from events e join profiles p on p.user_id = e.host_id
       where e.host_id = $1 order by e.start_date desc limit 100`,
      [viewerId ?? ""]
    ),
  ]);
  return {
    upcoming: (upcoming as Row[]).map((r) => toEvent(r, viewerId, today)),
    mine: (mine as Row[]).map((r) => toEvent(r, viewerId, today)),
  };
}
