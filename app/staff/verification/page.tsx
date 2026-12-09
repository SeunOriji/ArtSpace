import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSignIn } from "@/lib/auth";
import { db } from "@/lib/db";
import { isStaff } from "@/lib/staff";
import { Navbar } from "@/components/layout/navbar";
import { ReviewCard, type ReviewRequest } from "@/components/staff/review-card";

export const metadata: Metadata = { title: "Verification review", robots: { index: false } };

type Row = Record<string, unknown>;

export default async function StaffVerificationPage() {
  const userId = await requireSignIn("/staff/verification");
  // Everyone else gets the same 404 as a page that doesn't exist.
  if (!(await isStaff(userId))) notFound();

  const rows = (await db()`
    select v.user_id, v.status, v.submitted_at, v.reviewed_at, v.note, v.identity_path,
           p.username, coalesce(nullif(p.display_name, ''), p.username) as name, p.avatar_url, p.discipline, p.location,
           p.created_at as joined_at,
           a.id as work_id, a.title as work_title, a.image_url as work_image, a.craft_video_url,
           (select count(*) from artworks w where w.artist_id = v.user_id and w.status <> 'draft') as published
    from verification_requests v
    join profiles p on p.user_id = v.user_id
    left join artworks a on a.id = v.craft_work_id
    order by (v.status = 'in_review') desc,
             case when v.status = 'in_review' then v.submitted_at end asc,
             v.reviewed_at desc nulls last
    limit 100`) as Row[];

  const toRequest = (r: Row): ReviewRequest => ({
    userId: r.user_id as string,
    status: r.status as ReviewRequest["status"],
    submittedAt: new Date(r.submitted_at as string).toISOString(),
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at as string).toISOString() : null,
    note: r.note as string,
    identityIsPdf: String(r.identity_path).endsWith(".pdf"),
    username: r.username as string,
    name: r.name as string,
    avatarUrl: (r.avatar_url as string) || null,
    detail: [r.discipline, r.location].filter(Boolean).join(", "),
    joinedAt: new Date(r.joined_at as string).toISOString(),
    published: Number(r.published),
    work: r.work_id
      ? {
          id: r.work_id as string,
          title: r.work_title as string,
          imageUrl: r.work_image as string,
          videoUrl: (r.craft_video_url as string) || null,
        }
      : null,
  });

  const waiting = rows.filter((r) => r.status === "in_review").map(toRequest);
  const decided = rows.filter((r) => r.status !== "in_review").map(toRequest);

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-[900px] px-4 py-10 sm:px-6">
        <h1 className="font-heading text-3xl font-extrabold text-foreground">Verification review</h1>
        <p className="mt-2 max-w-2xl text-[15px] text-foreground-muted">
          Check that the person on the ID is the person in the studio photo, and that the Proof-of-Craft video shows
          them making the work. Approving adds the Verified artist badge to their profile and events.
        </p>

        <h2 className="mt-10 font-heading text-lg font-bold text-foreground">
          Waiting for review <span className="text-foreground-subtle">({waiting.length})</span>
        </h2>
        {waiting.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-border bg-surface px-5 py-6 text-sm text-foreground-muted">
            Nothing to review. New requests show up here as artists send them.
          </p>
        ) : (
          <div className="mt-4 flex flex-col gap-5">
            {waiting.map((r) => (
              <ReviewCard key={r.userId} request={r} />
            ))}
          </div>
        )}

        {decided.length > 0 && (
          <>
            <h2 className="mt-12 font-heading text-lg font-bold text-foreground">Recently decided</h2>
            <div className="mt-4 flex flex-col gap-3">
              {decided.map((r) => (
                <ReviewCard key={r.userId} request={r} />
              ))}
            </div>
          </>
        )}
      </main>
    </>
  );
}
