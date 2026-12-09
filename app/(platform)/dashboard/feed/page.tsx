import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  FeedList,
  FeedTabs,
  FollowingEmpty,
  SuggestedArtists,
} from "@/components/feed/feed-list";
import { PostComposer } from "@/components/profile/post-composer";
import { getFeed, getSuggestedArtists } from "@/lib/feed";
import { getFollowedIds } from "@/lib/follows";

export const metadata: Metadata = {
  title: "Feed",
  description: "New work and posts from artists and collectors on ArtSpace.",
};

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ feed?: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  const following = (await searchParams).feed === "following";
  // The artist's own posts stay in their Following feed too.
  const only = following
    ? [...(await getFollowedIds(userId)), userId]
    : undefined;
  const [items, artists] = await Promise.all([
    getFeed(userId, 40, only),
    getSuggestedArtists(userId),
  ]);

  return (
    <div className="px-5 py-7 lg:px-8 lg:py-8">
      <div className="mx-auto grid max-w-[1100px] gap-7 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h1 className="font-heading text-2xl font-extrabold text-foreground sm:text-3xl">
              Feed
            </h1>
            <Link
              href="/dashboard/portfolio/new"
              className="rounded-xl border border-border px-4 py-2 text-sm font-bold text-foreground transition-colors hover:bg-surface-raised"
            >
              Add a work
            </Link>
          </div>
          <div className="mb-6">
            <PostComposer userId={userId} />
          </div>
          <FeedTabs base="/dashboard/feed" following={following} />
          <FeedList
            items={items}
            signedIn
            empty={
              following ? (
                <FollowingEmpty />
              ) : (
                <>
                  <p className="font-heading text-lg font-bold text-foreground">
                    Nothing here yet
                  </p>
                  <p className="mx-auto mt-1.5 max-w-sm text-sm text-foreground-muted">
                    Post a studio update above, or publish a work, and it will
                    show up here for everyone.
                  </p>
                </>
              )
            }
          />
        </div>
        <aside className="hidden flex-col gap-5 lg:flex lg:sticky lg:top-7 lg:self-start">
          <SuggestedArtists artists={artists} />
        </aside>
      </div>
    </div>
  );
}
