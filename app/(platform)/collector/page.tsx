import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { DiscoverView } from "@/components/collector/discover/discover-view";
import { FeedList, SuggestedArtists } from "@/components/feed/feed-list";
import { getFeed, getSuggestedArtists } from "@/lib/feed";

export const metadata: Metadata = {
  title: "Discover",
  description: "New work and posts from artists on ArtSpace.",
};

export default async function CollectorDiscoverPage() {
  const { userId } = await auth();
  const [items, artists] = await Promise.all([getFeed(userId), getSuggestedArtists(userId)]);
  return (
    <DiscoverView
      signedIn={Boolean(userId)}
      rail={<SuggestedArtists artists={artists} />}
      feed={
        <FeedList
          items={items}
          signedIn={Boolean(userId)}
          empty={
            <>
              <p className="font-heading text-lg font-bold text-foreground">Nothing here yet</p>
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-foreground-muted">
                New work and posts from artists will show up here.{" "}
                <Link href="/collector/marketplace" className="font-semibold text-accent hover:underline">
                  Browse the marketplace
                </Link>
              </p>
            </>
          }
        />
      }
    />
  );
}
