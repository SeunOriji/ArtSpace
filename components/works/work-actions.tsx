"use client";

import Link from "next/link";
import { useState } from "react";
import { Bookmark, Heart, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useInteractionsStore } from "@/store/interactions.store";
import { WorkCommentsModal } from "@/components/dashboard/portfolio/work-comments-modal";

interface WorkActionsProps {
  workId: string;
  workTitle: string;
  likeCount: number;
  likedByViewer: boolean;
  commentCount: number;
  signedIn: boolean;
}

const buttonClass =
  "inline-flex items-center gap-2 rounded-xl border border-border px-3.5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised";

/** Like, save and comment on a published work. Visitors are sent to sign in first. */
export function WorkActions({ workId, workTitle, likeCount, likedByViewer, commentCount, signedIn }: WorkActionsProps) {
  // Until the store has heard from the server, trust what the page was rendered with.
  const storedLike = useInteractionsStore((s) => s.likedWorkIds[workId]);
  const saved = useInteractionsStore((s) => s.savedWorkIds[workId] ?? false);
  const toggleLike = useInteractionsStore((s) => s.toggleLike);
  const toggleSave = useInteractionsStore((s) => s.toggleSave);
  const [commentsOpen, setCommentsOpen] = useState(false);

  const liked = storedLike ?? likedByViewer;
  const likes = likeCount - (likedByViewer ? 1 : 0) + (liked ? 1 : 0);

  if (!signedIn) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/sign-in" className={buttonClass}>
          <Heart size={15} className="text-accent" />
          {likes > 0 ? likes : "Like"}
        </Link>
        <Link href="/sign-in" className={buttonClass}>
          <MessageCircle size={15} className="text-gold" />
          {commentCount > 0 ? `${commentCount} ${commentCount === 1 ? "comment" : "comments"}` : "Comment"}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => toggleLike(workId)}
        aria-pressed={liked}
        aria-label={liked ? "Unlike" : "Like"}
        className={cn(buttonClass, liked && "border-accent")}
      >
        <Heart size={15} className="text-accent" fill={liked ? "currentColor" : "none"} />
        {likes > 0 ? likes : "Like"}
      </button>
      <button
        type="button"
        onClick={() => toggleSave(workId)}
        aria-pressed={saved}
        className={cn(buttonClass, saved && "border-gold")}
      >
        <Bookmark size={15} className="text-gold" fill={saved ? "currentColor" : "none"} />
        {saved ? "Saved" : "Save"}
      </button>
      <button type="button" onClick={() => setCommentsOpen(true)} className={buttonClass}>
        <MessageCircle size={15} className="text-gold" />
        {commentCount > 0 ? `${commentCount} ${commentCount === 1 ? "comment" : "comments"}` : "Comment"}
      </button>
      <WorkCommentsModal workId={workId} workTitle={workTitle} open={commentsOpen} onOpenChange={setCommentsOpen} />
    </div>
  );
}
