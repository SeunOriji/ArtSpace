"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Facebook, Flag, Heart, MessageCircle, MoreVertical, Pencil, Share2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { deleteArtwork } from "@/app/actions/artworks";
import { cn, formatNairaShort, formatNumber } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ArtworkThumbnail } from "@/components/artwork-lightbox";
import { useInteractionsStore, type WorkComment } from "@/store/interactions.store";
import { WorkCommentsModal } from "./work-comments-modal";
import { ReportDialog } from "@/components/report/report-dialog";

export type WorkStatus = "for-sale" | "showcase" | "sold" | "draft" | "commission";

export interface Work {
  id: string;
  title: string;
  medium: string;
  status: WorkStatus;
  price?: number;
  priceLabel?: string;
  limited?: { sold: number; total: number };
  likes?: number;
  comments?: WorkComment[];
  /** Comments stored on the server, for real works. */
  commentCount?: number;
  image?: string;
  imageLarge?: string;
  /** The signed-in artist's own saved work: shows Edit and Delete, and links to its page. */
  own?: boolean;
}

const badgeText: Record<WorkStatus, string> = {
  "for-sale": "For sale",
  showcase: "Not for sale",
  sold: "Sold",
  draft: "Draft",
  commission: "Commission",
};

export function WorkCard({ work }: { work: Work }) {
  const isDraft = work.status === "draft";
  const isSold = work.status === "sold";
  const badge = work.limited ? `Limited · ${work.limited.sold}/${work.limited.total}` : badgeText[work.status];

  const liked = useInteractionsStore((s) => s.likedWorkIds[work.id] ?? false);
  const toggleLike = useInteractionsStore((s) => s.toggleLike);
  const storedCommentCount = useInteractionsStore((s) => s.commentsByWork[work.id]?.length ?? 0);
  const reported = useInteractionsStore((s) => s.reportedWorkIds[work.id] ?? false);
  const reportWork = useInteractionsStore((s) => s.reportWork);

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const router = useRouter();

  function handleDelete() {
    startDelete(async () => {
      const result = await deleteArtwork(work.id);
      if (result.error) setDeleteError(result.error);
      else router.refresh();
    });
  }

  const likeCount = (work.likes ?? 0) + (liked ? 1 : 0);
  const commentCount = work.commentCount ?? (work.comments?.length ?? 0) + storedCommentCount;

  // Read at click time (not during render) so server and client markup can't differ.
  const shareUrl = () => `${window.location.origin}${work.own ? `/works/${work.id}` : "/dashboard/portfolio"}`;
  const shareText = `${work.title} on ArtSpace`;

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard API unavailable — silently ignore, link sharing still works via the other options
    }
  }

  function openShareWindow(url: string) {
    window.open(url, "_blank", "noopener,noreferrer,width=600,height=600");
    setShareOpen(false);
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div
        className={`relative aspect-square overflow-hidden rounded-xl bg-gradient-to-br from-surface-overlay to-surface-raised ${
          isDraft ? "border border-dashed border-border" : "border border-border"
        }`}
      >
        {work.image && (
          <ArtworkThumbnail
            artwork={{ id: work.id, image: work.image, imageLarge: work.imageLarge ?? work.image, title: work.title }}
            sizes="(min-width: 1024px) 22vw, 45vw"
          />
        )}
        {isSold && <div className="pointer-events-none absolute inset-0 bg-background/50" />}

        {confirmingDelete && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/90 p-4 text-center">
            <p className="text-sm font-bold text-foreground">Delete “{work.title}”?</p>
            <p className="text-xs text-foreground-muted">This removes the work and its photos. It can&apos;t be undone.</p>
            {deleteError && <p role="alert" className="text-xs text-red-400">{deleteError}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-bold text-red-300 transition-colors hover:bg-red-500/30 disabled:opacity-60"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmingDelete(false)}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-bold text-foreground transition-colors hover:bg-surface-raised"
              >
                Keep
              </button>
            </div>
          </div>
        )}

        <span
          className={`pointer-events-none absolute left-2.5 top-2.5 rounded-full border border-border-subtle bg-background/85 px-2.5 py-1 text-[10px] font-bold ${
            work.limited
              ? "text-gold"
              : work.status === "commission"
              ? "text-accent"
              : isDraft
              ? "text-gold"
              : isSold
              ? "text-foreground-subtle"
              : "text-foreground-muted"
          }`}
        >
          {badge}
        </span>

        {(work.own || !isDraft) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="More options"
                className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg border border-border-subtle bg-background/85 text-foreground-muted transition-colors hover:text-foreground"
              >
                <MoreVertical size={14} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {work.own ? (
                <>
                  {!isDraft && (
                    <DropdownMenuItem asChild>
                      <Link href={`/works/${work.id}`}>
                        <ExternalLink size={14} />
                        View work page
                      </Link>
                    </DropdownMenuItem>
                  )}
                  {!isSold && (
                    <DropdownMenuItem asChild>
                      <Link href={`/dashboard/portfolio/${work.id}/edit`}>
                        <Pencil size={14} />
                        Edit
                      </Link>
                    </DropdownMenuItem>
                  )}
                  {!isSold && (
                    <DropdownMenuItem destructive onClick={() => setConfirmingDelete(true)}>
                      <Trash2 size={14} />
                      Delete
                    </DropdownMenuItem>
                  )}
                </>
              ) : (
                <DropdownMenuItem disabled={reported} destructive onClick={() => setReporting(true)}>
                  <Flag size={14} />
                  {reported ? "Reported — thanks" : "Report artwork"}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {!isDraft && (
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => toggleLike(work.id)}
            aria-pressed={liked}
            className={cn(
              "flex items-center gap-1.5 text-xs font-semibold transition-colors",
              liked ? "text-accent" : "text-foreground-muted hover:text-foreground"
            )}
          >
            <Heart size={16} fill={liked ? "currentColor" : "none"} />
            {formatNumber(likeCount)}
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            className="flex items-center gap-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:text-foreground"
          >
            <MessageCircle size={16} />
            {formatNumber(commentCount)}
          </button>

          <DropdownMenu open={shareOpen} onOpenChange={setShareOpen}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Share"
                className="flex items-center gap-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:text-foreground"
              >
                <Share2 size={16} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={handleCopyLink}>
                {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                {copied ? "Copied!" : "Copy link"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() =>
                  openShareWindow(
                    `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl())}`
                  )
                }
              >
                <span className="flex h-3.5 w-3.5 items-center justify-center text-[11px] font-black">𝕏</span>
                Share to X
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  openShareWindow(`https://api.whatsapp.com/send?text=${encodeURIComponent(`${shareText} ${shareUrl()}`)}`)
                }
              >
                <span className="flex h-3.5 w-3.5 items-center justify-center text-[11px] font-black">W</span>
                Share to WhatsApp
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  openShareWindow(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl())}`)
                }
              >
                <Facebook size={14} />
                Share to Facebook
              </DropdownMenuItem>
              {typeof navigator !== "undefined" && "share" in navigator && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      navigator.share?.({ title: shareText, url: shareUrl() }).catch(() => {});
                      setShareOpen(false);
                    }}
                  >
                    <Share2 size={14} />
                    More options…
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-heading text-sm font-bold text-foreground">{work.title}</p>
          <p className="truncate text-xs text-foreground-muted">{work.medium}</p>
        </div>

        {isDraft ? (
          <Link
            href={work.own ? `/dashboard/portfolio/${work.id}/edit` : "/dashboard/portfolio/new"}
            className="flex-shrink-0 rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-bold text-foreground transition-colors hover:bg-surface-raised"
          >
            Finish
          </Link>
        ) : (
          work.price !== undefined && (
            <p
              className={`flex-shrink-0 font-heading text-sm font-bold ${
                isSold ? "text-foreground-subtle" : "text-accent"
              }`}
            >
              {work.priceLabel ? `${work.priceLabel} ` : ""}
              {formatNairaShort(work.price)}
            </p>
          )
        )}
      </div>

      {!isDraft && (
        <WorkCommentsModal
          workId={work.id}
          workTitle={work.title}
          seedComments={work.comments}
          open={commentsOpen}
          onOpenChange={setCommentsOpen}
        />
      )}
      <ReportDialog kind="work" targetId={work.id} open={reporting} onOpenChange={setReporting} onSent={() => reportWork(work.id)} />
    </div>
  );
}
