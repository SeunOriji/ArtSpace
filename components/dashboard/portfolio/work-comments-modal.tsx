"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Flag, MessageCircle, Send, Trash2 } from "lucide-react";
import { ReportButton } from "@/components/report/report-dialog";
import { addComment as postComment, deleteComment, getComments, type ServerComment } from "@/app/actions/interactions";
import { postTime } from "@/components/profile/format";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { isRealWork, useInteractionsStore, type WorkComment } from "@/store/interactions.store";

interface ShownComment extends WorkComment {
  canDelete?: boolean;
  canReport?: boolean;
}

function fromServer(c: ServerComment): ShownComment {
  return {
    id: c.id,
    author: c.author,
    authorInitials: c.author.slice(0, 1).toUpperCase(),
    text: c.text,
    timeLabel: postTime(c.createdAt),
    canDelete: c.canDelete,
    canReport: !c.mine,
  };
}

// Selectors must return a referentially stable value when the underlying state
// is unchanged, or useSyncExternalStore re-renders in an infinite loop. A `?? []`
// fallback inline in the selector creates a new array every call, so it's hoisted here.
const EMPTY_COMMENTS: WorkComment[] = [];

interface WorkCommentsModalProps {
  workId: string;
  workTitle: string;
  seedComments?: WorkComment[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function WorkCommentsModal({
  workId,
  workTitle,
  seedComments = [],
  open,
  onOpenChange,
}: WorkCommentsModalProps) {
  const storedComments = useInteractionsStore((s) => s.commentsByWork[workId] ?? EMPTY_COMMENTS);
  const addComment = useInteractionsStore((s) => s.addComment);
  const [draft, setDraft] = useState("");
  const real = isRealWork(workId);
  const [serverComments, setServerComments] = useState<ShownComment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const comments: ShownComment[] = real ? serverComments ?? [] : [...seedComments, ...storedComments];

  // Real works keep their comments in the database: fetch them each time the dialog opens.
  useEffect(() => {
    if (!open || !real) return;
    let cancelled = false;
    getComments(workId).then(
      (list) => !cancelled && setServerComments(list.map(fromServer)),
      () => !cancelled && setServerComments([])
    );
    return () => {
      cancelled = true;
    };
  }, [open, real, workId]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    if (!real) {
      addComment(workId, text);
      setDraft("");
      return;
    }
    setPosting(true);
    setError(null);
    try {
      const result = await postComment(workId, text);
      if (result.ok) {
        setServerComments((list) => [...(list ?? []), fromServer(result.comment)]);
        setDraft("");
      } else {
        setError(result.error);
      }
    } catch {
      setError("Couldn't post the comment. Check your connection and try again.");
    } finally {
      setPosting(false);
    }
  }

  async function handleDelete(id: string) {
    const before = serverComments;
    setServerComments((list) => (list ?? []).filter((c) => c.id !== id));
    const result = await deleteComment(id).catch(() => ({ ok: false as const, error: "Couldn't delete it." }));
    if (!result.ok) {
      setServerComments(before);
      setError(result.error);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <div className="flex h-full min-h-0 flex-col">
          <DialogHeader>
            <DialogTitle>Comments</DialogTitle>
            <p className="mt-1 truncate text-sm text-foreground-muted">{workTitle}</p>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 sm:px-7">
            {real && serverComments === null ? (
              <p className="py-12 text-center text-sm text-foreground-subtle">Loading comments…</p>
            ) : comments.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2.5 py-12 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-overlay text-foreground-subtle">
                  <MessageCircle size={18} />
                </span>
                <p className="text-sm font-semibold text-foreground">No comments yet</p>
                <p className="text-xs text-foreground-subtle">Be the first to share your thoughts.</p>
              </div>
            ) : (
              <ul className="flex flex-col gap-4">
                {comments.map((comment) => (
                  <li key={comment.id} className="flex items-start gap-3">
                    <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-gold text-xs font-bold text-background">
                      {comment.authorInitials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-bold text-foreground">{comment.author}</span>
                        <span className="text-xs text-foreground-subtle">{comment.timeLabel}</span>
                        {comment.canReport && (
                          <ReportButton
                            kind="comment"
                            targetId={comment.id}
                            className={`inline-flex items-center rounded-md p-1 text-foreground-subtle transition-colors hover:bg-surface-overlay hover:text-red-400 ${comment.canDelete ? "ml-auto" : "ml-auto self-center"}`}
                          >
                            <Flag size={13} aria-label="Report this comment" />
                          </ReportButton>
                        )}
                        {comment.canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(comment.id)}
                            aria-label="Delete comment"
                            className={`self-center rounded-md p-1 text-foreground-subtle transition-colors hover:bg-surface-overlay hover:text-red-400 ${comment.canReport ? "" : "ml-auto"}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                      <p className="mt-0.5 text-sm leading-relaxed text-foreground-muted">{comment.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {error && (
            <p role="alert" className="border-t border-border px-6 pt-3 text-xs text-red-400 sm:px-7">
              {error}
            </p>
          )}
          <form
            onSubmit={handleSubmit}
            className="flex flex-none items-center gap-2.5 border-t border-border bg-surface-raised px-6 py-4 sm:px-7"
          >
            <input
              type="text"
              value={draft}
              maxLength={500}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Add a comment…"
              className="min-w-0 flex-1 rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground outline-none transition focus:border-accent placeholder:text-foreground-subtle"
            />
            <button
              type="submit"
              disabled={!draft.trim() || posting}
              aria-label="Post comment"
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-accent text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-surface-overlay disabled:text-foreground-subtle"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
