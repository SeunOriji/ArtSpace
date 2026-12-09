"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, ExternalLink, FileText, X } from "lucide-react";
import { decideVerification } from "@/app/actions/staff";
import { Avatar } from "@/components/profile/avatar";
import { cn } from "@/lib/utils";

export interface ReviewRequest {
  userId: string;
  status: "in_review" | "verified" | "rejected";
  submittedAt: string;
  reviewedAt: string | null;
  note: string;
  identityIsPdf: boolean;
  username: string;
  name: string;
  avatarUrl: string | null;
  detail: string;
  joinedAt: string;
  published: number;
  work: { id: string; title: string; imageUrl: string; videoUrl: string | null } | null;
}

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const doc = (userId: string, item: "identity" | "studio") =>
  `/api/verification/document?user=${encodeURIComponent(userId)}&item=${item}`;

export function ReviewCard({ request: r }: { request: ReviewRequest }) {
  const router = useRouter();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const open = r.status === "in_review";

  function decide(verified: boolean) {
    setError(null);
    start(async () => {
      const result = await decideVerification(r.userId, verified, note);
      if (!result.ok) setError(result.error);
      else router.refresh();
    });
  }

  return (
    <article className={cn("rounded-2xl border border-border bg-surface", open ? "p-5 sm:p-6" : "px-5 py-4")}>
      <header className="flex flex-wrap items-center gap-3">
        <Avatar
          name={r.name}
          url={r.avatarUrl}
          sizes={open ? "44px" : "32px"}
          className={cn(
            "rounded-full bg-gradient-to-br from-accent to-gold font-heading font-extrabold text-background",
            open ? "h-11 w-11 text-sm" : "h-8 w-8 text-xs"
          )}
        />
        <div className="min-w-0 flex-1">
          <Link href={`/u/${r.username}`} className="font-bold text-foreground hover:text-accent">
            {r.name} <span className="font-normal text-foreground-subtle">@{r.username}</span>
          </Link>
          <p className="text-xs text-foreground-muted">
            {open
              ? `Sent ${date.format(new Date(r.submittedAt))}. Joined ${date.format(new Date(r.joinedAt))}, ${r.published} published ${r.published === 1 ? "work" : "works"}.${r.detail ? ` ${r.detail}.` : ""}`
              : `${r.status === "verified" ? "Verified" : "Rejected"} ${r.reviewedAt ? date.format(new Date(r.reviewedAt)) : ""}${r.note ? `: “${r.note}”` : ""}`}
          </p>
        </div>
        {!open && (
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-bold",
              r.status === "verified" ? "border border-gold text-gold" : "border border-border text-foreground-muted"
            )}
          >
            {r.status === "verified" ? "Verified" : "Rejected"}
          </span>
        )}
      </header>

      {open && (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Evidence label="Government ID">
              {r.identityIsPdf ? (
                <a
                  href={doc(r.userId, "identity")}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-full min-h-40 flex-col items-center justify-center gap-2 text-sm font-semibold text-accent"
                >
                  <FileText size={28} />
                  Open the PDF
                </a>
              ) : (
                <DocImage src={doc(r.userId, "identity")} alt={`${r.name}'s ID`} />
              )}
            </Evidence>
            <Evidence label="In the studio">
              <DocImage src={doc(r.userId, "studio")} alt={`${r.name} in their studio`} />
            </Evidence>
            <Evidence label={r.work ? `Proof of Craft: ${r.work.title}` : "Proof of Craft"}>
              {r.work?.videoUrl ? (
                <video src={r.work.videoUrl} poster={r.work.imageUrl} controls preload="none" className="h-48 w-full bg-black object-contain" />
              ) : (
                <p className="flex h-48 items-center justify-center px-4 text-center text-sm text-foreground-muted">
                  The chosen work was deleted or lost its video.
                </p>
              )}
            </Evidence>
          </div>

          {rejecting && (
            <label className="mt-5 block text-sm font-semibold text-foreground">
              What should they fix? They&apos;ll see this.
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="For example: the ID photo is blurred, so the name can't be read."
                className="mt-2 w-full rounded-xl border border-border bg-surface-raised px-3.5 py-2.5 text-sm font-normal text-foreground placeholder:text-foreground-subtle focus:border-accent focus:outline-none"
              />
            </label>
          )}

          {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}

          <div className="mt-5 flex flex-wrap gap-2">
            {rejecting ? (
              <>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => decide(false)}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-500/90 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-60"
                >
                  <X size={15} />
                  {pending ? "Sending…" : "Reject and tell them"}
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setRejecting(false)}
                  className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-raised"
                >
                  Back
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={pending || !r.work?.videoUrl}
                  onClick={() => decide(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-50"
                >
                  <BadgeCheck size={15} />
                  {pending ? "Verifying…" : "Verify artist"}
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setRejecting(true)}
                  className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-raised"
                >
                  Reject
                </button>
                {r.work && (
                  <Link
                    href={`/works/${r.work.id}`}
                    target="_blank"
                    className="ml-auto inline-flex items-center gap-1.5 px-2 py-2.5 text-sm font-semibold text-foreground-muted hover:text-foreground"
                  >
                    Open the work <ExternalLink size={13} />
                  </Link>
                )}
              </>
            )}
          </div>
        </>
      )}
    </article>
  );
}

function Evidence({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <figure className="overflow-hidden rounded-xl border border-border bg-surface-raised">
      {children}
      <figcaption className="truncate border-t border-border px-3 py-2 text-xs font-semibold text-foreground-muted">{label}</figcaption>
    </figure>
  );
}

function DocImage({ src, alt }: { src: string; alt: string }) {
  return (
    <a href={src} target="_blank" rel="noreferrer" title="Open full size">
      {/* Private documents come through our own route, so next/image's optimizer can't fetch them. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="h-48 w-full object-contain" />
    </a>
  );
}
