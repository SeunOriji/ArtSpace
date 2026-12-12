"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { asUser, db } from "@/lib/db";
import { ensureCurrentProfile } from "@/lib/profiles";
import { commissionChanged, commissionRequested, notifyAfter } from "@/lib/notify";

type Notice = Parameters<typeof commissionChanged>[2];
import type { CommissionSettings } from "@/store/commissions.store";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";
import { standingError } from "@/lib/standing";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PRICE = 1_000_000_000;

export type CommissionStatus = "requested" | "quoted" | "declined" | "withdrawn" | "active" | "completed";

export interface QuoteInput {
  title: string;
  total: number;
  depositPercent: number;
  deliveryDate: string;
  revisionsIncluded: number;
  note: string;
  /** How long until the sketch, e.g. "1 week". */
  sketchStageLabel: string;
  milestones: { label: string; amount: number }[];
}

export interface CommissionParty {
  userId: string;
  username: string;
  name: string;
  avatarUrl: string | null;
}

export interface CommissionRecord {
  id: string;
  artist: CommissionParty;
  collector: CommissionParty;
  title: string;
  brief: string;
  budgetMin: number | null;
  budgetMax: number | null;
  neededBy: string | null;
  status: CommissionStatus;
  quote: QuoteInput | null;
  stage: number;
  createdAt: string;
  quotedAt: string | null;
  acceptedAt: string | null;
  completedAt: string | null;
}

type Result = { ok: true } | { ok: false; error: string };
type Row = Record<string, unknown>;

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

function party(r: Row, p: "a" | "c"): CommissionParty {
  const username = r[`${p}_username`] as string;
  return {
    userId: r[`${p}_id`] as string,
    username,
    name: (r[`${p}_name`] as string) || username,
    avatarUrl: (r[`${p}_avatar`] as string) || null,
  };
}

function toRecord(r: Row): CommissionRecord {
  return {
    id: r.id as string,
    artist: party(r, "a"),
    collector: party(r, "c"),
    title: r.title as string,
    brief: r.brief as string,
    budgetMin: r.budget_min === null ? null : Number(r.budget_min),
    budgetMax: r.budget_max === null ? null : Number(r.budget_max),
    neededBy: (r.needed_by as string | null) ?? null,
    status: r.status as CommissionStatus,
    quote: (r.quote as QuoteInput | null) ?? null,
    stage: Number(r.stage),
    createdAt: iso(r.created_at)!,
    quotedAt: iso(r.quoted_at),
    acceptedAt: iso(r.accepted_at),
    completedAt: iso(r.completed_at),
  };
}

const SELECT = `select k.id, k.title, k.brief, k.budget_min, k.budget_max, k.status, k.quote, k.stage,
    k.created_at, k.quoted_at, k.accepted_at, k.completed_at, to_char(k.needed_by, 'YYYY-MM-DD') as needed_by,
    a.user_id as a_id, a.username as a_username, a.display_name as a_name, a.avatar_url as a_avatar,
    c.user_id as c_id, c.username as c_username, c.display_name as c_name, c.avatar_url as c_avatar
  from commissions k
  join profiles a on a.user_id = k.artist_id
  join profiles c on c.user_id = k.collector_id`;

function refresh() {
  revalidatePath("/dashboard/commissions");
  revalidatePath("/collector/commissions");
}

/** Everything the signed-in person is part of, as the artist and as the collector, plus their settings. */
export async function getMyCommissions(): Promise<{
  asArtist: CommissionRecord[];
  asCollector: CommissionRecord[];
  settings: CommissionSettings | null;
}> {
  const { userId } = await auth();
  if (!userId) return { asArtist: [], asCollector: [], settings: null };
  const [rows, settings] = await asUser(userId, (sql) => [
    sql.query(`${SELECT} where k.artist_id = $1 or k.collector_id = $1 order by k.created_at desc limit 300`, [userId]),
    sql`select commission_settings from profiles where user_id = ${userId}`,
  ]);
  const all = (rows as Row[]).map(toRecord);
  return {
    asArtist: all.filter((c) => c.artist.userId === userId),
    asCollector: all.filter((c) => c.collector.userId === userId),
    settings: ((settings as Row[])[0]?.commission_settings as CommissionSettings | null) ?? null,
  };
}

/** Whether an artist takes commissions, for their public profile. */
export async function getCommissionSettingsFor(artistId: string): Promise<CommissionSettings | null> {
  const [row] = (await db()`select commission_settings from profiles where user_id = ${artistId} and role = 'artist'`) as Row[];
  return (row?.commission_settings as CommissionSettings | null) ?? null;
}

export interface CommissionRequestInput {
  artistUsername: string;
  title: string;
  brief: string;
  budgetMin: number | null;
  budgetMax: number | null;
  neededBy: string | null;
}

export async function requestCommission(input: CommissionRequestInput): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in to request a commission." };
  {
    const blocked = await standingError(userId, "make");
    if (blocked) return { ok: false, error: blocked };
  }
  if (!(await allow(userId, "commission"))) return { ok: false, error: SLOW_DOWN };
  const me = await ensureCurrentProfile();
  const title = input.title.trim();
  const brief = input.brief.trim();
  if (!title) return { ok: false, error: "Give the commission a short title." };
  if (title.length > 120) return { ok: false, error: "Keep the title under 120 characters." };
  if (!brief) return { ok: false, error: "Describe what you'd like made." };
  if (brief.length > 2000) return { ok: false, error: "Keep the brief under 2,000 characters." };
  const money = (n: number | null) => (n === null ? null : Number.isInteger(n) && n > 0 && n <= MAX_PRICE ? n : NaN);
  const min = money(input.budgetMin);
  const max = money(input.budgetMax);
  if (Number.isNaN(min) || Number.isNaN(max)) return { ok: false, error: "Budget must be a whole number of naira." };
  if (min !== null && max !== null && min > max) return { ok: false, error: "The lowest budget is above the highest." };
  if (input.neededBy && (!DATE.test(input.neededBy) || new Date(input.neededBy) < new Date(new Date().toDateString())))
    return { ok: false, error: "Pick a date in the future, or leave it blank." };

  const handle = input.artistUsername.trim().toLowerCase();
  const [artist] = (await db()`select user_id, commission_settings from profiles
                              where username = ${handle} and role = 'artist' and can_make(user_id) and not has_blocked(user_id, ${userId})`) as Row[];
  if (!artist) return { ok: false, error: "That artist couldn't be found." };
  if (artist.user_id === me?.userId || artist.user_id === userId) return { ok: false, error: "You can't commission yourself." };
  const settings = artist.commission_settings as CommissionSettings | null;
  if (settings && !settings.isOpen) return { ok: false, error: "This artist isn't taking commissions right now." };

  let newId: string;
  try {
    const [rows] = await asUser(userId, (sql) => [
      sql`insert into commissions (artist_id, collector_id, title, brief, budget_min, budget_max, needed_by)
          values (${artist.user_id as string}, ${userId}, ${title}, ${brief}, ${min}, ${max}, ${input.neededBy || null})
          returning id`,
    ]);
    newId = (rows as Row[])[0].id as string;
  } catch {
    return { ok: false, error: "Couldn't send the request. Try again." };
  }
  refresh();
  notifyAfter(() => commissionRequested(newId, userId));
  return { ok: true };
}

function checkQuote(q: QuoteInput): string | null {
  if (!q.title?.trim() || q.title.length > 120) return "Give the quote a title under 120 characters.";
  if (!Number.isInteger(q.total) || q.total < 1 || q.total > MAX_PRICE) return "Enter a total price.";
  if (![20, 30, 50].includes(q.depositPercent)) return "Pick a deposit of 20, 30 or 50 percent.";
  if (!DATE.test(q.deliveryDate ?? "")) return "Pick a delivery date.";
  if (!Number.isInteger(q.revisionsIncluded) || q.revisionsIncluded < 0 || q.revisionsIncluded > 10)
    return "Revisions must be between 0 and 10.";
  if ((q.note ?? "").length > 1000) return "Keep the note under 1,000 characters.";
  if (!Array.isArray(q.milestones) || q.milestones.length > 8) return "Use at most 8 milestones.";
  for (const m of q.milestones) {
    if (!m.label?.trim() || m.label.length > 80) return "Every milestone needs a short name.";
    if (!Number.isInteger(m.amount) || m.amount < 0 || m.amount > MAX_PRICE) return "Milestone amounts must be whole naira.";
  }
  return null;
}

/** Runs one guarded update as the signed-in person; fails if nothing matched. */
async function guarded(text: string, params: unknown[], failure: string, notice?: Notice): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  if (!UUID.test(params[0] as string)) return { ok: false, error: "That commission doesn't exist." };
  try {
    const [rows] = await asUser(userId, (sql) => [sql.query(text, [...params, userId])]);
    if ((rows as Row[]).length === 0) return { ok: false, error: failure };
  } catch {
    return { ok: false, error: failure };
  }
  refresh();
  if (notice) notifyAfter(() => commissionChanged(params[0] as string, userId, notice));
  return { ok: true };
}

export async function sendQuote(id: string, quote: QuoteInput): Promise<Result> {
  const problem = checkQuote(quote);
  if (problem) return { ok: false, error: problem };
  const clean: QuoteInput = {
    title: quote.title.trim(),
    total: quote.total,
    depositPercent: quote.depositPercent,
    deliveryDate: quote.deliveryDate,
    revisionsIncluded: quote.revisionsIncluded,
    note: (quote.note ?? "").trim(),
    sketchStageLabel: String(quote.sketchStageLabel ?? "").slice(0, 30),
    milestones: quote.milestones.map((m) => ({ label: m.label.trim(), amount: m.amount })),
  };
  return guarded(
    `update commissions set status = 'quoted', quote = $2::jsonb, quoted_at = now(), updated_at = now()
     where id = $1 and artist_id = $3 and status in ('requested', 'quoted') returning id`,
    [id, JSON.stringify(clean)],
    "This request can't be quoted any more.",
    "quoted"
  );
}

export async function declineRequest(id: string): Promise<Result> {
  return guarded(
    `update commissions set status = 'declined', updated_at = now()
     where id = $1 and artist_id = $2 and status in ('requested', 'quoted') returning id`,
    [id],
    "This request can't be declined any more.",
    "declined"
  );
}

export async function withdrawRequest(id: string): Promise<Result> {
  return guarded(
    `update commissions set status = 'withdrawn', updated_at = now()
     where id = $1 and collector_id = $2 and status = 'requested' returning id`,
    [id],
    "This request can't be withdrawn any more.",
    "withdrawn"
  );
}

export async function respondToQuote(id: string, accept: boolean): Promise<Result> {
  return guarded(
    accept
      ? `update commissions set status = 'active', stage = 0, accepted_at = now(), updated_at = now()
         where id = $1 and collector_id = $2 and status = 'quoted' returning id`
      : `update commissions set status = 'declined', updated_at = now()
         where id = $1 and collector_id = $2 and status = 'quoted' returning id`,
    [id],
    "This quote can't be answered any more.",
    accept ? "accepted" : "quote-declined"
  );
}

/**
 * Moves an active commission to its next step. The artist confirms the deposit (0) and finishes the work (2);
 * the collector approves the sketch (1) and the delivered work (3), which completes it.
 */
export async function advanceCommission(id: string, fromStage: number): Promise<Result> {
  if (![0, 1, 2, 3].includes(fromStage)) return { ok: false, error: "That step doesn't exist." };
  const who = fromStage === 0 || fromStage === 2 ? "artist_id" : "collector_id";
  const next =
    fromStage === 3
      ? `status = 'completed', completed_at = now()`
      : `stage = ${fromStage + 1}`;
  return guarded(
    `update commissions set ${next}, updated_at = now()
     where id = $1 and ${who} = $3 and status = 'active' and stage = $2 returning id`,
    [id, fromStage],
    "This step has already been done, or isn't yours to do.",
    "stage"
  );
}

const TURNAROUNDS = ["1–2 weeks", "2–4 weeks", "4–6 weeks", "6–8 weeks", "8–12 weeks"];

export async function saveCommissionSettings(settings: CommissionSettings): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  const profile = await ensureCurrentProfile();
  if (profile?.role !== "artist") return { ok: false, error: "Only artists have commission settings." };
  const s = settings;
  if (!Array.isArray(s.tiers) || s.tiers.length > 6) return { ok: false, error: "Use at most 6 price tiers." };
  for (const t of s.tiers) {
    if (!t.label?.trim() || t.label.length > 40 || (t.sizeLabel ?? "").length > 60)
      return { ok: false, error: "Every tier needs a short name." };
    if (!Number.isInteger(t.fromPrice) || t.fromPrice < 0 || t.fromPrice > MAX_PRICE)
      return { ok: false, error: "Tier prices must be whole naira." };
  }
  if (![20, 30, 50].includes(s.depositPercent)) return { ok: false, error: "Pick a deposit of 20, 30 or 50 percent." };
  if (!TURNAROUNDS.includes(s.turnaroundLabel)) return { ok: false, error: "Pick a turnaround time." };
  if (!Number.isInteger(s.maxSlots) || s.maxSlots < 1 || s.maxSlots > 20) return { ok: false, error: "Slots must be 1 to 20." };
  if ((s.termsText ?? "").length > 1000) return { ok: false, error: "Keep your terms under 1,000 characters." };
  const clean: CommissionSettings = {
    isOpen: Boolean(s.isOpen),
    tiers: s.tiers.map((t) => ({ id: String(t.id).slice(0, 40), label: t.label.trim(), sizeLabel: (t.sizeLabel ?? "").trim(), fromPrice: t.fromPrice })),
    depositPercent: s.depositPercent,
    turnaroundLabel: s.turnaroundLabel,
    acceptedTypes: Object.fromEntries(
      Object.entries(s.acceptedTypes ?? {}).slice(0, 20).map(([k, v]) => [k.slice(0, 30), Boolean(v)])
    ),
    maxSlots: s.maxSlots,
    requireBrief: Boolean(s.requireBrief),
    termsText: (s.termsText ?? "").trim(),
  };
  await asUser(userId, (sql) => [
    sql`update profiles set commission_settings = ${JSON.stringify(clean)}::jsonb, updated_at = now() where user_id = ${userId}`,
  ]);
  revalidatePath("/dashboard/commissions");
  return { ok: true };
}
