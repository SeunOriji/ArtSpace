import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { DiscoverView } from "@/components/collector/discover/discover-view";
import {
  FeedList,
  FeedTabs,
  FollowingEmpty,
  SuggestedArtists,
} from "@/components/feed/feed-list";
import { getFeed, getSuggestedArtists } from "@/lib/feed";
import { getFollowedIds } from "@/lib/follows";

export const metadata: Metadata = {
  title: "Discover",
  description: "New work and posts from artists on ArtSpace.",
};

export default async function CollectorDiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ feed?: string }>;
}) {
  const { userId } = await auth();
  const following =
    Boolean(userId) && (await searchParams).feed === "following";
  const only = following ? await getFollowedIds(userId) : undefined;
  const [items, artists] = await Promise.all([
    getFeed(userId, 40, only),
    getSuggestedArtists(userId),
  ]);
  return (
    <DiscoverView
      signedIn={Boolean(userId)}
      rail={<SuggestedArtists artists={artists} />}
      feed={
        <>
          {userId && <FeedTabs base="/collector" following={following} />}
          <FeedList
            items={items}
            signedIn={Boolean(userId)}
            empty={
              following ? (
                <FollowingEmpty />
              ) : (
                <>
                  <p className="font-heading text-lg font-bold text-foreground">
                    Nothing here yet
                  </p>
                  <p className="mx-auto mt-1.5 max-w-sm text-sm text-foreground-muted">
                    New work and posts from artists will show up here.{" "}
                    <Link
                      href="/collector/marketplace"
                      className="font-semibold text-accent hover:underline"
                    >
                      Browse the marketplace
                    </Link>
                  </p>
                </>
              )
            }
          />
        </>
      }
    />
  );
}
