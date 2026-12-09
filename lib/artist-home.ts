import "server-only";
import { db } from "@/lib/db";

type Row = Record<string, unknown>;

export type StepState = "done" | "active" | "pending";

export interface SetupStep {
  label: string;
  subtitle: string | null;
  state: StepState;
  action: { label: string; href: string } | null;
}

export interface HomeWork {
  id: string;
  title: string;
  image: string;
  href: string;
}

export interface ArtistHome {
  steps: SetupStep[];
  completePct: number;
  stats: { likes: number; comments: number; orders: number; earnings: number };
  works: HomeWork[];
  workCount: number;
}

const PORTFOLIO_TARGET = 5;

/** The artist dashboard's home page, built from the artist's own records. */
export async function getArtistHome(userId: string): Promise<ArtistHome> {
  const sql = db();
  const [[me], [counts], works, [week]] = (await Promise.all([
    sql`select p.avatar_url, p.bio, p.settings->>'payoutProvider' as payout,
               (select status from verification_requests v where v.user_id = p.user_id) as verification
        from profiles p where p.user_id = ${userId}`,
    sql`select count(*) filter (where status <> 'draft') as published,
               count(*) filter (where craft_video_url is not null) as with_video,
               count(*) as total
        from artworks where artist_id = ${userId}`,
    sql`select id, title, image_url, status from artworks where artist_id = ${userId}
        order by created_at desc limit 4`,
    sql`select
          (select count(*) from work_likes l join artworks a on a.id = l.work_id
            where a.artist_id = ${userId} and l.user_id <> ${userId} and l.created_at > now() - interval '7 days') as likes,
          (select count(*) from work_comments c join artworks a on a.id = c.work_id
            where a.artist_id = ${userId} and c.author_id <> ${userId} and c.created_at > now() - interval '7 days') as comments,
          (select count(*) from orders where artist_id = ${userId} and created_at > now() - interval '7 days'
            and status <> 'cancelled') as orders,
          (select coalesce(sum(total), 0) from orders where artist_id = ${userId}
            and status in ('paid', 'shipped', 'delivered') and paid_at > now() - interval '7 days') as earnings`,
  ])) as Row[][];

  const published = Number(counts?.published ?? 0);
  const withVideo = Number(counts?.with_video ?? 0);
  const verification = (me?.verification as string | null) ?? null;
  const hasProfile = Boolean(me?.avatar_url) && String(me?.bio ?? "").trim().length > 0;

  const raw: (Omit<SetupStep, "state"> & { done: boolean })[] = [
    { label: "Create your account", subtitle: null, action: null, done: true },
    {
      label: "Add a profile photo and bio",
      subtitle: hasProfile ? null : "Collectors want to know who made the work",
      action: { label: "Edit profile", href: "/dashboard/portfolio" },
      done: hasProfile,
    },
    {
      label: `Publish ${PORTFOLIO_TARGET} works to your portfolio`,
      subtitle: `${Math.min(published, PORTFOLIO_TARGET)} of ${PORTFOLIO_TARGET} published`,
      action: { label: published ? "Add more" : "Add a work", href: "/dashboard/portfolio/new" },
      done: published >= PORTFOLIO_TARGET,
    },
    {
      label: "Record a Proof-of-Craft video",
      subtitle: "Needed before a work can go on sale",
      action: { label: "Add one", href: "/dashboard/portfolio" },
      done: withVideo > 0,
    },
    {
      label: "Get verified",
      subtitle:
        verification === "in_review"
          ? "Submitted, waiting for review"
          : verification === "rejected"
            ? "Not approved. You can send new documents"
            : "ID, studio photo and a craft video",
      action: { label: verification === "in_review" ? "View" : "Start", href: "/dashboard/verification" },
      done: verification === "verified",
    },
    {
      label: "Choose how you get paid",
      subtitle: "Online payment isn't switched on yet; this saves your choice",
      action: { label: "Choose", href: "/dashboard/settings" },
      done: Boolean(me?.payout),
    },
  ];

  let activeGiven = false;
  const steps: SetupStep[] = raw.map(({ done, ...s }) => {
    if (done) return { ...s, subtitle: null, action: null, state: "done" as const };
    const state: StepState = activeGiven ? "pending" : "active";
    activeGiven = true;
    return { ...s, state };
  });

  return {
    steps,
    completePct: Math.round((steps.filter((s) => s.state === "done").length / steps.length) * 100),
    stats: {
      likes: Number(week?.likes ?? 0),
      comments: Number(week?.comments ?? 0),
      orders: Number(week?.orders ?? 0),
      earnings: Number(week?.earnings ?? 0),
    },
    works: (works as Row[]).map((w) => ({
      id: w.id as string,
      title: w.title as string,
      image: w.image_url as string,
      href: w.status === "draft" ? "/dashboard/portfolio" : `/works/${w.id}`,
    })),
    workCount: Number(counts?.total ?? 0),
  };
}
