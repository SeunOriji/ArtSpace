import Image from "next/image";
import type { Post, Profile } from "@/lib/profiles";
import { postTime } from "./format";
import { DeletePostButton } from "./delete-post-button";
import { Avatar } from "./avatar";
import { Flag } from "lucide-react";
import { ReportButton } from "@/components/report/report-dialog";

/** One post: the author line, the text, and the photo at its own shape. */
export function PostCard({ post, author, canDelete, canReport }: { post: Post; author: Profile; canDelete?: boolean; canReport?: boolean }) {
  const name = author.displayName || author.username;
  return (
    <article className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <header className="flex items-center gap-3">
        <Avatar
          name={name}
          url={author.avatarUrl}
          sizes="36px"
          className="h-9 w-9 rounded-full bg-surface-overlay font-heading text-xs font-extrabold text-gold"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-foreground">{name}</p>
          <p className="text-xs text-foreground-subtle">
            <time dateTime={post.createdAt}>{postTime(post.createdAt)}</time>
          </p>
        </div>
        {canDelete && <DeletePostButton postId={post.id} />}
        {canReport && (
          <ReportButton
            kind="post"
            targetId={post.id}
            className="inline-flex items-center rounded-md p-1.5 text-foreground-subtle transition-colors hover:bg-surface-overlay hover:text-red-400"
          >
            <Flag size={14} aria-label="Report this post" />
          </ReportButton>
        )}
      </header>

      {post.body && (
        <p className="mt-3 whitespace-pre-line break-words text-[15px] leading-relaxed text-foreground">{post.body}</p>
      )}

      {post.imageUrl && (
        <div className="mt-3 overflow-hidden rounded-xl border border-border-subtle bg-background">
          <Image
            src={post.imageUrl}
            alt={post.body ? `Photo with ${name}'s post` : `Photo posted by ${name}`}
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

export function EmptyPosts({ own }: { own: boolean }) {
  return (
    <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
      <p className="font-heading text-lg font-bold text-foreground">{own ? "Nothing posted yet" : "No posts yet"}</p>
      <p className="mx-auto mt-1.5 max-w-sm text-sm text-foreground-muted">
        {own
          ? "Share a work you've collected, a studio visit, or what you're looking for. Anyone can see your posts."
          : "When they post, it will show up here."}
      </p>
    </div>
  );
}
