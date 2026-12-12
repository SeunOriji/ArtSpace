import Image from "next/image";
import { Flag } from "lucide-react";
import { ReportButton } from "@/components/report/report-dialog";
import Link from "next/link";
import { Avatar } from "@/components/profile/avatar";
import { DeletePostButton } from "@/components/profile/delete-post-button";
import { postTime } from "@/components/profile/format";
import { WorkActions } from "@/components/works/work-actions";
import { editionLabel, MEDIUMS } from "@/lib/artworks-db";
import type { FeedAuthor, FeedItem, SuggestedArtist } from "@/lib/feed";
import { formatNaira } from "@/lib/utils";

function AuthorLine({ author, at, note, action }: { author: FeedAuthor; at: string; note?: string; action?: React.ReactNode }) {
  return (
    <header className="flex items-center gap-3">
      <Link href={`/u/${author.username}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar
          name={author.name}
          url={author.avatarUrl}
          sizes="36px"
          className="h-9 w-9 rounded-full bg-surface-overlay font-heading text-xs font-extrabold text-gold"
        />
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-foreground hover:text-accent">{author.name}</span>
          <span className="block truncate text-xs text-foreground-subtle">
            {note ? `${note} · ` : ""}
            <time dateTime={at}>{postTime(at)}</time>
          </span>
        </span>
      </Link>
      {action}
    </header>
  );
}

function WorkItem({ item, signedIn }: { item: Extract<FeedItem, { kind: "work" }>; signedIn: boolean }) {
  const w = item.work;
  const left = w.editionSize ? w.editionSize - w.editionsSold : w.status === "sold" ? 0 : 1;
  const priceLine =
    w.status === "sold" || left < 1
      ? "Sold"
      : w.forSale && w.price
        ? formatNaira(w.price)
        : "Not for sale";
  return (
    <article className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <AuthorLine author={item.author} at={item.at} note="New work" />
      <Link
        href={`/works/${w.id}`}
        className="relative mt-3 block aspect-[4/3] overflow-hidden rounded-xl border border-border-subtle bg-background"
      >
        <Image
          src={w.imageUrl}
          alt={`${w.title} by ${w.artistName}`}
          fill
          sizes="(min-width: 768px) 640px, 100vw"
          className="object-cover transition-transform duration-300 hover:scale-[1.02]"
        />
      </Link>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/works/${w.id}`} className="block truncate font-heading text-base font-bold text-foreground hover:text-accent">
            {w.title}
          </Link>
          <p className="truncate text-xs text-foreground-subtle">
            {[MEDIUMS[w.medium], w.dimensions, editionLabel(w)].filter(Boolean).join(" · ")}
          </p>
        </div>
        <span className="flex-shrink-0 font-heading text-sm font-extrabold text-accent">{priceLine}</span>
      </div>
      <div className="mt-3">
        <WorkActions
          workId={w.id}
          workTitle={w.title}
          likeCount={w.likeCount}
          likedByViewer={w.likedByViewer}
          commentCount={w.commentCount}
          signedIn={signedIn}
        />
      </div>
    </article>
  );
}

function PostItem({ item, signedIn }: { item: Extract<FeedItem, { kind: "post" }>; signedIn: boolean }) {
  const { post, author } = item;
  return (
    <article className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <AuthorLine
        author={author}
        at={item.at}
        action={
          item.own ? (
            <DeletePostButton postId={post.id} />
          ) : signedIn ? (
            <ReportButton
              kind="post"
              targetId={post.id}
              className="inline-flex items-center rounded-md p-1.5 text-foreground-subtle transition-colors hover:bg-surface-overlay hover:text-red-400"
            >
              <Flag size={14} aria-label="Report this post" />
            </ReportButton>
          ) : undefined
        }
      />
      {post.body && (
        <p className="mt-3 whitespace-pre-line break-words text-[15px] leading-relaxed text-foreground">{post.body}</p>
      )}
      {post.imageUrl && (
        <div className="mt-3 overflow-hidden rounded-xl border border-border-subtle bg-background">
          <Image
            src={post.imageUrl}
            alt={post.body ? `Photo with ${author.name}'s post` : `Photo posted by ${author.name}`}
            width={1600}
            height={1200}
            sizes="(min-width: 768px) 640px, 100vw"
            className="h-auto max-h-[640px] w-full object-contain"
          />
        </div>
      )}
    </article>
  );
}

/** New work and posts from everyone on ArtSpace, newest first. */
export function FeedList({ items, signedIn, empty }: { items: FeedItem[]; signedIn: boolean; empty: React.ReactNode }) {
  if (items.length === 0) {
    return <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">{empty}</div>;
  }
  return (
    <div className="flex flex-col gap-5">
      {items.map((item) =>
        item.kind === "work" ? <WorkItem key={item.id} item={item} signedIn={signedIn} /> : <PostItem key={item.id} item={item} signedIn={signedIn} />
      )}
    </div>
  );
}

export function SuggestedArtists({ artists }: { artists: SuggestedArtist[] }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <h3 className="mb-4 text-sm font-bold text-foreground">Artists on ArtSpace</h3>
      {artists.length === 0 ? (
        <p className="text-sm text-foreground-muted">Artists will show up here once they publish work.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {artists.map((a) => (
            <Link key={a.username} href={`/u/${a.username}`} className="group flex items-center gap-3">
              <Avatar
                name={a.name}
                url={a.avatarUrl}
                sizes="36px"
                className="h-9 w-9 rounded-full bg-surface-overlay font-heading text-xs font-bold text-gold"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-foreground group-hover:text-accent">{a.name}</span>
                <span className="block truncate text-xs text-foreground-subtle">
                  {[a.location, `${a.works} work${a.works === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** "Everyone" and "Following" above a feed. The choice is in the URL, so it survives reloads and links. */
export function FeedTabs({ base, following }: { base: string; following: boolean }) {
  const tab = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
      active ? "bg-accent text-white" : "text-foreground-muted hover:bg-surface-raised hover:text-foreground"
    }`;
  return (
    <nav aria-label="Whose posts to show" className="mb-5 flex gap-2">
      <Link href={base} aria-current={!following ? "page" : undefined} className={tab(!following)}>
        Everyone
      </Link>
      <Link href={`${base}?feed=following`} aria-current={following ? "page" : undefined} className={tab(following)}>
        Following
      </Link>
    </nav>
  );
}

/** What the Following tab shows before someone follows anyone. */
export function FollowingEmpty() {
  return (
    <>
      <p className="font-heading text-lg font-bold text-foreground">Follow artists to fill this feed</p>
      <p className="mx-auto mt-1.5 max-w-sm text-sm text-foreground-muted">
        Open an artist&apos;s profile and press Follow. Their new works and posts will show up here.
      </p>
    </>
  );
}
