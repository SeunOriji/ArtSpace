"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { decideReport } from "@/app/actions/staff";
import { CATEGORY_LABEL, dueLabel, isUrgent, type ReportCategory, type ReportKind } from "@/lib/moderation";
import { cn } from "@/lib/utils";

export interface ReportItem {
  id: string;
  kind: ReportKind;
  category: ReportCategory;
  status: "open" | "actioned" | "dismissed";
  dueAt: string;
  createdAt: string;
  decidedAt: string | null;
  decisionNote: string;
  details: string;
  snapshot: string;
  reporter: { name: string; username: string | null };
  target: { name: string; username: string; state: string } | null;
  work: { title: string; imageUrl: string } | null;
  linkRaw: string | null;
  prior: number;
  violationPreview: string;
  isMine: boolean;
}

const KIND_LABEL: Record<ReportKind, string> = {
  work: "Artwork",
  comment: "Comment",
  post: "Post",
  message: "Private message",
  profile: "Profile",
  copyright: "Copyright notice",
};
const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const STATE_LABEL: Record<string, string> = { limited: "Limited", suspended: "Suspended", removed: "Removed" };

export function ReportCard({ report: r }: { report: ReportItem }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const open = r.status === "open";
  const due = dueLabel(new Date(r.dueAt));

  function decide(decision: "dismiss" | "violation" | "zero_tolerance") {
    if (decision === "zero_tolerance" && !window.confirm(`Remove @${r.target?.username} permanently? They won't be able to sign in.`)) return;
    setError(null);
    start(async () => {
      const result = await decideReport(r.id, decision, note);
      if (!result.ok) setError(result.error);
      else {
        if (result.warning) window.alert(result.warning);
        router.refresh();
      }
    });
  }

  return (
    <article className={cn("rounded-2xl border bg-surface", open ? "p-5 sm:p-6" : "px-5 py-4", open && due.overdue ? "border-red-500/40" : "border-border")}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-heading text-[15px] font-bold text-foreground">{CATEGORY_LABEL[r.category]}</span>
        <span className="rounded-full border border-border px-2.5 py-0.5 text-[11px] font-semibold text-foreground-muted">{KIND_LABEL[r.kind]}</span>
        {isUrgent(r.category) && open && <span className="rounded-full bg-red-500/10 px-2.5 py-0.5 text-[11px] font-bold text-red-400">Urgent</span>}
        <span className="ml-auto text-xs font-medium text-foreground-muted">
          {open ? <span className={due.overdue ? "text-red-400" : ""}>{due.text}</span> : r.status === "actioned" ? "Action taken" : "No violation"}
        </span>
      </header>

      <p className="mt-1 text-xs text-foreground-subtle">
        Sent {date.format(new Date(r.createdAt))} by{" "}
        {r.reporter.username ? (
          <Link href={`/u/${r.reporter.username}`} className="hover:text-accent">@{r.reporter.username}</Link>
        ) : (
          r.reporter.name
        )}
      </p>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        {r.work && (
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-border bg-surface-raised">
            <Image src={r.work.imageUrl} alt={r.work.title} fill sizes="96px" className="object-cover" />
          </div>
        )}
        <div className="min-w-0 flex-1 text-sm">
          {r.target && (
            <p className="text-foreground">
              About{" "}
              <Link href={`/u/${r.target.username}`} className="font-bold hover:text-accent">
                {r.target.name} <span className="font-normal text-foreground-subtle">@{r.target.username}</span>
              </Link>
              {STATE_LABEL[r.target.state] && (
                <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-[11px] font-semibold text-foreground-muted">{STATE_LABEL[r.target.state]}</span>
              )}
            </p>
          )}
          {r.linkRaw && <p className="mt-1 break-all text-foreground-muted">Link given: {r.linkRaw}</p>}
          {r.snapshot && <p className="mt-2 whitespace-pre-wrap rounded-xl bg-surface-raised px-3 py-2 text-foreground-muted">{r.snapshot}</p>}
          {r.details && (
            <p className="mt-2 whitespace-pre-wrap text-foreground">
              <span className="text-foreground-subtle">What they wrote: </span>
              {r.details}
            </p>
          )}
          {r.reporter.username === null && <p className="mt-2 break-words text-xs text-foreground-subtle">From: {r.reporter.name}</p>}
        </div>
      </div>

      {open ? (
        r.isMine ? (
          <p className="mt-5 rounded-xl bg-surface-raised px-4 py-3 text-sm text-foreground-muted">
            This report is about you or from you, so another staff member has to decide it.
          </p>
        ) : (
          <div className="mt-5 border-t border-border pt-5">
            <label className="block text-sm font-semibold text-foreground" htmlFor={`note-${r.id}`}>
              Note <span className="font-normal text-foreground-subtle">(the person sees it if you confirm a violation)</span>
            </label>
            <textarea
              id={`note-${r.id}`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              maxLength={1000}
              className="mt-1.5 w-full resize-y rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
            />
            {r.target && (
              <p className="mt-2 text-xs text-foreground-muted">
                If confirmed: {r.violationPreview} <span className="text-foreground-subtle">({r.prior} earlier in the last 12 months.)</span>
              </p>
            )}
            {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={pending} onClick={() => decide("violation")} className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-background transition-colors hover:bg-accent-hover disabled:opacity-60">
                Confirm violation
              </button>
              <button type="button" disabled={pending} onClick={() => decide("dismiss")} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised disabled:opacity-60">
                No violation
              </button>
              {r.target && (
                <button type="button" disabled={pending} onClick={() => decide("zero_tolerance")} className="ml-auto rounded-xl border border-red-500/40 px-4 py-2 text-sm font-semibold text-red-400 transition-colors hover:bg-red-500/10 disabled:opacity-60">
                  Zero tolerance: remove account
                </button>
              )}
            </div>
          </div>
        )
      ) : (
        r.decisionNote && <p className="mt-3 text-sm text-foreground-muted">“{r.decisionNote}”</p>
      )}
    </article>
  );
}
