import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink, Pencil, Settings } from "lucide-react";
import { requireSignIn } from "@/lib/auth";
import { ensureCurrentProfile, getPostsByAuthor } from "@/lib/profiles";
import { ProfileHeader } from "@/components/profile/profile-header";
import { EditProfileDialog } from "@/components/profile/edit-profile-dialog";
import { PostComposer } from "@/components/profile/post-composer";
import { ProfilePhotoPicker } from "@/components/profile/profile-photo-picker";
import { EmptyPosts, PostCard } from "@/components/profile/post-card";
import { ShareButton } from "@/components/share-button";

export const metadata: Metadata = { title: "My profile" };

const buttonClass =
  "inline-flex items-center gap-2 rounded-xl border border-border px-3.5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised";

export default async function CollectorProfilePage() {
  await requireSignIn("/collector/profile");
  const profile = await ensureCurrentProfile();
  if (!profile) redirect("/onboarding");
  const posts = await getPostsByAuthor(profile.userId, 50, profile.userId);

  return (
    <div className="mx-auto max-w-[760px] px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
      <ProfileHeader
        profile={profile}
        postCount={posts.length}
        photoControl={
          <ProfilePhotoPicker
            userId={profile.userId}
            name={profile.displayName || profile.username}
            url={profile.avatarUrl}
          />
        }
        actions={
          <>
            <EditProfileDialog
              username={profile.username}
              displayName={profile.displayName}
              bio={profile.bio}
              trigger={
                <button type="button" className={buttonClass}>
                  <Pencil size={15} className="text-gold" />
                  Edit profile
                </button>
              }
            />
            <Link href={`/u/${profile.username}`} className={buttonClass}>
              <ExternalLink size={15} className="text-gold" />
              View public page
            </Link>
            <ShareButton title={`${profile.displayName || profile.username} on ArtSpace`} path={`/u/${profile.username}`} className={buttonClass} />
            <Link href="/collector/settings" className={buttonClass}>
              <Settings size={15} className="text-gold" />
              Settings
            </Link>
          </>
        }
      />

      <h2 className="mb-3 mt-8 font-heading text-lg font-bold text-foreground">Posts</h2>
      <div className="space-y-4">
        <PostComposer userId={profile.userId} />
        {posts.length === 0 ? (
          <EmptyPosts own />
        ) : (
          posts.map((post) => <PostCard key={post.id} post={post} author={profile} canDelete />)
        )}
      </div>
    </div>
  );
}
