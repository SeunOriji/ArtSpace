import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { MessageCircle, Pencil } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { getPostsByAuthor, getProfileById, getProfileByUsername, isVerifiedArtist } from "@/lib/profiles";
import { ProfileHeader } from "@/components/profile/profile-header";
import { EmptyPosts, PostCard } from "@/components/profile/post-card";
import { ShareButton } from "@/components/share-button";
import { RequestCommissionButton } from "@/components/profile/request-commission-button";
import { getCommissionSettingsFor } from "@/app/actions/commissions";
import { WorksGrid } from "@/components/profile/works-grid";
import { getArtworksByArtist } from "@/lib/artworks-db";
import { getFollowState } from "@/lib/follows";
import { FollowButton } from "@/components/follow/follow-button";
import { ReportButton } from "@/components/report/report-dialog";
import { BlockButton } from "@/components/blocks/block-button";
import { hasBlocked } from "@/lib/blocks";

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { userId } = await auth();
  const profile = await getProfileByUsername((await params).username, userId);
  if (!profile) return { title: "Profile not found" };
  const name = profile.displayName || `@${profile.username}`;
  return {
    title: `${name} (@${profile.username})`,
    description: profile.bio || `${name}'s profile on ArtSpace.`,
  };
}

/** Anyone's public profile and posts. Visible without signing in. */
export default async function PublicProfilePage({ params }: Props) {
  const { username } = await params;
  const { userId } = await auth();
  const profile = await getProfileByUsername(username, userId);
  if (!profile) notFound();
  const posts = await getPostsByAuthor(profile.userId, 50, userId);
  const works =
    profile.role === "artist"
      ? (await getArtworksByArtist(profile.userId, userId)).filter((w) => w.status !== "draft")
      : [];
  const isOwner = userId === profile.userId;
  const ownPage = profile.role === "collector" ? "/collector/profile" : "/dashboard/portfolio";
  const viewer = userId && !isOwner ? await getProfileById(userId) : null;
  const iBlocked = userId && !isOwner ? await hasBlocked(userId, profile.userId) : false;
  const inbox = viewer?.role === "artist" ? "/dashboard/messages" : "/collector/messages";
  const messageHref = `${inbox}?with=${encodeURIComponent(profile.username)}`;
  // Artists take commissions unless they've switched them off.
  const commissionSettings = profile.role === "artist" ? await getCommissionSettingsFor(profile.userId) : null;
  const takesCommissions = profile.role === "artist" && (commissionSettings?.isOpen ?? true);
  const follow = profile.role === "artist" ? await getFollowState(profile.userId, userId) : null;

  const buttonClass =
    "inline-flex items-center gap-2 rounded-xl border border-border px-3.5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised";

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-[760px] px-4 py-10 sm:px-6 lg:py-14">
        <ProfileHeader
          profile={profile}
          postCount={posts.length}
          verified={profile.role === "artist" && (await isVerifiedArtist(profile.userId))}
          followers={follow?.followers}
          actions={
            <>
              {isOwner && (
                <Link href={ownPage} className={buttonClass}>
                  <Pencil size={15} className="text-gold" />
                  Edit your profile
                </Link>
              )}
              {!isOwner && follow && (
                <FollowButton
                  username={profile.username}
                  following={follow.following}
                  signedIn={Boolean(userId)}
                  className={buttonClass}
                />
              )}
              {!isOwner && (
                <Link
                  href={userId ? messageHref : `/sign-in?redirect_url=${encodeURIComponent(messageHref)}`}
                  className={buttonClass}
                >
                  <MessageCircle size={15} className="text-gold" />
                  Message
                </Link>
              )}
              {!isOwner &&
                takesCommissions &&
                (userId ? (
                  <RequestCommissionButton
                    artistUsername={profile.username}
                    artistName={profile.displayName || profile.username}
                    turnaroundLabel={commissionSettings?.turnaroundLabel}
                    termsText={commissionSettings?.termsText}
                    className={buttonClass}
                  />
                ) : (
                  <Link href={`/sign-in?redirect_url=${encodeURIComponent(`/u/${profile.username}`)}`} className={buttonClass}>
                    Request a commission
                  </Link>
                ))}
              <ShareButton
                title={`${profile.displayName || profile.username} on ArtSpace`}
                path={`/u/${profile.username}`}
                className={buttonClass}
              />
              {!isOwner && <ReportButton kind="profile" targetId={profile.username} signedIn={!!userId} className={buttonClass} />}
              {!isOwner && userId && <BlockButton username={profile.username} blocked={iBlocked} className={buttonClass} />}
            </>
          }
        />
        {profile.role === "artist" && (
          <>
            <h2 className="mb-3 mt-8 font-heading text-lg font-bold text-foreground">Works</h2>
            {works.length ? (
              <WorksGrid works={works} />
            ) : (
              <p className="rounded-2xl border border-dashed border-border px-6 py-8 text-center text-sm text-foreground-muted">
                {isOwner ? "Works you publish from your portfolio show here." : "No works published yet."}
              </p>
            )}
          </>
        )}

        <h2 className="mb-3 mt-8 font-heading text-lg font-bold text-foreground">Posts</h2>
        <div className="space-y-4">
          {posts.length === 0 ? (
            <EmptyPosts own={isOwner} />
          ) : (
            posts.map((post) => <PostCard key={post.id} post={post} author={profile} canDelete={isOwner} canReport={!isOwner && !!userId} />)
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
