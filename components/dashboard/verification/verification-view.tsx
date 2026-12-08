"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { Check, ChevronLeft, Clock, FileCheck2, IdCard, Paperclip, ShieldCheck, Store, Video, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { useVerificationStore, type VerificationItem } from "@/store/verification.store";

const MAX_BYTES: Record<VerificationItem, number> = {
  identity: 10 * 1024 * 1024,
  studio: 10 * 1024 * 1024,
  craft: 200 * 1024 * 1024,
};

const items: {
  key: VerificationItem;
  icon: typeof IdCard;
  title: string;
  body: string;
  accept: string;
  acceptLabel: string;
}[] = [
  {
    key: "identity",
    icon: IdCard,
    title: "Government ID",
    body: "A clear photo of your passport, driver's licence, national ID or voter's card. Only our review team sees it.",
    accept: "image/jpeg,image/png,application/pdf",
    acceptLabel: "JPG, PNG or PDF, up to 10MB",
  },
  {
    key: "studio",
    icon: Store,
    title: "Photo of you in your studio",
    body: "You with work in progress, so we can match the person on the ID to the person making the art.",
    accept: "image/jpeg,image/png",
    acceptLabel: "JPG or PNG, up to 10MB",
  },
  {
    key: "craft",
    icon: Video,
    title: "Proof-of-Craft video",
    body: "Up to 90 seconds of you working on a piece, face and hands visible. It can be the same clip you add to a listing.",
    accept: "video/mp4,video/quicktime",
    acceptLabel: "MP4 or MOV, up to 200MB",
  },
];

const dateFormat = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });

export function VerificationView() {
  const hasMounted = useHasMounted();
  const submitted = useVerificationStore((s) => s.submitted);
  const status = useVerificationStore((s) => s.status);
  const submittedAt = useVerificationStore((s) => s.submittedAt);
  const submitForReview = useVerificationStore((s) => s.submitForReview);

  const ready = hasMounted && items.every((i) => submitted[i.key]);
  const inReview = hasMounted && status === "in-review";

  return (
    <div className="mx-auto max-w-[760px] px-5 py-7 lg:px-8 lg:py-8">
      <div className="mb-6 flex items-center gap-3">
        <Link
          href="/dashboard"
          aria-label="Back to home"
          className="flex h-[34px] w-[34px] flex-shrink-0 items-center justify-center rounded-lg border border-border bg-surface-raised text-foreground-muted transition-colors hover:text-foreground"
        >
          <ChevronLeft size={16} />
        </Link>
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-foreground">Get verified</h1>
          <p className="mt-0.5 text-sm text-foreground-muted">
            Verified artists get a badge, rank higher in search and can sell works as originals.
          </p>
        </div>
      </div>

      {inReview ? (
        <div className="flex gap-4 rounded-2xl border border-gold/40 bg-gold/5 p-5">
          <Clock size={20} className="mt-0.5 flex-shrink-0 text-gold" />
          <div>
            <p className="font-heading text-base font-bold text-foreground">We&apos;re reviewing your documents</p>
            <p className="mt-1 text-sm leading-relaxed text-foreground-muted">
              Submitted {submittedAt ? dateFormat.format(new Date(submittedAt)) : "just now"}. Most reviews finish within
              72 hours, and we&apos;ll notify you either way.
            </p>
          </div>
        </div>
      ) : (
        <>
          <ol className="flex flex-col gap-3">
            {items.map((item, i) => (
              <UploadStep key={item.key} item={item} index={i} fileName={hasMounted ? submitted[item.key] : undefined} />
            ))}
          </ol>

          <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-xs text-foreground-muted">
              <ShieldCheck size={15} className="flex-shrink-0 text-gold" />
              Your documents are only used to verify you and are never shown on your profile.
            </p>
            <button
              type="button"
              onClick={submitForReview}
              disabled={!ready}
              className="flex-shrink-0 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              Submit for review
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function UploadStep({ item, index, fileName }: { item: (typeof items)[number]; index: number; fileName?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const attach = useVerificationStore((s) => s.attach);
  const remove = useVerificationStore((s) => s.remove);
  const [error, setError] = useState<string | null>(null);
  const Icon = item.icon;

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!item.accept.split(",").includes(file.type)) return setError(`That file type isn't accepted. Use ${item.acceptLabel}.`);
    if (file.size > MAX_BYTES[item.key]) return setError(`That file is too large. Use ${item.acceptLabel}.`);
    setError(null);
    attach(item.key, file.name);
  }

  return (
    <li className={cn("rounded-2xl border bg-surface p-5", fileName ? "border-border" : "border-border-subtle")}>
      <div className="flex gap-4">
        <span
          className={cn(
            "flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border",
            fileName ? "border-accent bg-accent text-white" : "border-border text-foreground-muted"
          )}
          aria-hidden
        >
          {fileName ? <Check size={16} strokeWidth={3} /> : <Icon size={16} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-base font-bold text-foreground">
            <span className="sr-only">Step {index + 1}: </span>
            {item.title}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-foreground-muted">{item.body}</p>

          <input ref={inputRef} type="file" accept={item.accept} onChange={handleChange} className="hidden" />
          {fileName ? (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-background px-3.5 py-2.5">
              <span className="flex min-w-0 items-center gap-2 text-sm text-foreground">
                <FileCheck2 size={15} className="flex-shrink-0 text-emerald-400" />
                <span className="truncate">{fileName}</span>
              </span>
              <button
                type="button"
                onClick={() => remove(item.key)}
                aria-label={`Remove ${item.title}`}
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-foreground-muted transition-colors hover:text-foreground"
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-border px-4 py-2.5 text-sm font-bold text-foreground transition-colors hover:border-accent/60"
            >
              <Paperclip size={15} className="text-gold" />
              Choose file
              <span className="font-medium text-foreground-subtle">· {item.acceptLabel}</span>
            </button>
          )}
          {error && (
            <p role="alert" className="mt-2 text-xs text-red-400">
              {error}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
