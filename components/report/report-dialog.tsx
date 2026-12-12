"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { Flag } from "lucide-react";
import { submitReport } from "@/app/actions/reports";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CATEGORY_LABEL, categoriesFor, responseHours, type ReportCategory, type ReportKind } from "@/lib/moderation";
import { cn } from "@/lib/utils";

const WHAT: Record<ReportKind, string> = {
  work: "this artwork",
  comment: "this comment",
  post: "this post",
  message: "this message",
  profile: "this profile",
  copyright: "this",
};

interface ReportDialogProps {
  kind: ReportKind;
  /** The id of the work, comment, post or message, or the username for a profile. */
  targetId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once the report has been sent. */
  onSent?: () => void;
}

/** Asks what's wrong and sends the report to ArtSpace staff. The person reported is never told who reported them. */
export function ReportDialog({ kind, targetId, open, onOpenChange, onSent }: ReportDialogProps) {
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();
  const categories = categoriesFor(kind);

  function change(next: boolean) {
    onOpenChange(next);
    if (!next) {
      // Start fresh next time, once the closing animation is done.
      setTimeout(() => {
        setCategory(null);
        setDetails("");
        setError(null);
        setSent(false);
      }, 200);
    }
  }

  function send() {
    if (!category) return setError("Choose what's wrong.");
    setError(null);
    start(async () => {
      const result = await submitReport({ kind, targetId, category, details });
      if (!result.ok) return setError(result.error);
      setSent(true);
      onSent?.();
    });
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{sent ? "Report sent" : `Report ${WHAT[kind]}`}</DialogTitle>
          <DialogDescription>
            {sent
              ? "Thank you. A reviewer will look at it. The person you reported isn't told who sent it."
              : "Reports go to ArtSpace staff, not to the person you're reporting."}
          </DialogDescription>
        </DialogHeader>

        {sent ? (
          <div className="px-6 pb-6 sm:px-7">
            <button
              type="button"
              onClick={() => change(false)}
              className="rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-background transition-colors hover:bg-accent-hover"
            >
              Done
            </button>
            <p className="mt-4 text-xs text-foreground-subtle">
              If someone is in immediate danger, contact the police or emergency services first. ArtSpace isn&apos;t an emergency service.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4 overflow-y-auto px-6 py-5 sm:px-7">
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-foreground">What&apos;s wrong?</legend>
              <div className="flex flex-col gap-1.5">
                {categories.map((c) => (
                  <label
                    key={c}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors",
                      category === c ? "border-accent bg-accent/10 text-foreground" : "border-border text-foreground-muted hover:bg-surface-raised"
                    )}
                  >
                    <input type="radio" name="category" checked={category === c} onChange={() => setCategory(c)} className="accent-accent" />
                    {CATEGORY_LABEL[c]}
                  </label>
                ))}
              </div>
            </fieldset>

            {category === "copyright" && (
              <p className="rounded-xl bg-surface-raised px-3.5 py-2.5 text-xs text-foreground-muted">
                Are you the rights holder? Use the{" "}
                <Link href="/copyright" className="font-semibold text-accent hover:text-accent-hover">
                  copyright notice form
                </Link>{" "}
                instead, so we have what we need to act on it.
              </p>
            )}

            <div>
              <label htmlFor="report-details" className="mb-1.5 block text-sm font-semibold text-foreground">
                More detail <span className="font-normal text-foreground-subtle">{category === "other" ? "(needed)" : "(optional)"}</span>
              </label>
              <textarea
                id="report-details"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={3}
                maxLength={2000}
                className="w-full resize-y rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              />
            </div>

            {category && <p className="text-xs text-foreground-subtle">We aim to respond within {responseHours(category)} hours.</p>}
            {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={pending}
                onClick={send}
                className="rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-background transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                {pending ? "Sending…" : "Send report"}
              </button>
              <button
                type="button"
                onClick={() => change(false)}
                className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** A "Report" button that opens the dialog. Signed-out visitors are sent to sign in. */
export function ReportButton({
  kind,
  targetId,
  signedIn = true,
  className,
  children,
}: {
  kind: ReportKind;
  targetId: string;
  signedIn?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const label = children ?? (
    <>
      <Flag size={14} aria-hidden />
      Report
    </>
  );
  if (!signedIn)
    return (
      <Link href="/sign-in" className={className}>
        {label}
      </Link>
    );
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {label}
      </button>
      <ReportDialog kind={kind} targetId={targetId} open={open} onOpenChange={setOpen} />
    </>
  );
}
