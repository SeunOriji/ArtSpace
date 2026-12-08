"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, Check, ChevronLeft, Clock, FileCheck2, IdCard, Paperclip, ShieldCheck, Store, Video, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { resizeImageToBlob } from "@/lib/resize-image";
import { useVerificationStore, type VerificationItem } from "@/store/verification.store";

const MAX_BYTES = 4 * 1024 * 1024;

const uploads: {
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
    accept: "image/jpeg,image/png,image/webp,application/pdf",
    acceptLabel: "photo or PDF, PDFs up to 4MB",
  },
  {
    key: "studio",
    icon: Store,
    title: "Photo of you in your studio",
    body: "You with work in progress, so we can match the person on the ID to the person making the art.",
    accept: "image/jpeg,image/png,image/webp",
    acceptLabel: "JPG, PNG or WebP",
  },
];

const dateFormat = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });

export interface CraftWork {
  id: string;
  title: string;
  imageUrl: string;
}

export function VerificationView({ craftWorks }: { craftWorks: CraftWork[] }) {
  const loaded = useVerificationStore((s) => s.loaded);
  const load = useVerificationStore((s) => s.load);
  const status = useVerificationStore((s) => s.status);
  const submittedAt = useVerificationStore((s) => s.submittedAt);
  const note = useVerificationStore((s) => s.note);
  const documents = useVerificationStore((s) => s.documents);
  const craftWorkId = useVerificationStore((s) => s.craftWorkId);
  const submitForReview = useVerificationStore((s) => s.submitForReview);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void load().catch(() => {});
  }, [load]);

  const ready = Boolean(documents.identity && documents.studio && craftWorkId && craftWorks.some((w) => w.id === craftWorkId));

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    setError(await submitForReview());
    setSubmitting(false);
  }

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

      {!loaded ? (
        <p className="py-16 text-center text-sm text-foreground-subtle">Loading…</p>
      ) : status === "verified" ? (
        <div className="flex gap-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-5">
          <BadgeCheck size={20} className="mt-0.5 flex-shrink-0 text-emerald-400" />
          <div>
            <p className="font-heading text-base font-bold text-foreground">You&apos;re verified</p>
            <p className="mt-1 text-sm leading-relaxed text-foreground-muted">Your badge shows on your profile and works.</p>
          </div>
        </div>
      ) : status === "in-review" ? (
        <div className="flex gap-4 rounded-2xl border border-gold/40 bg-gold/5 p-5">
          <Clock size={20} className="mt-0.5 flex-shrink-0 text-gold" />
          <div>
            <p className="font-heading text-base font-bold text-foreground">We&apos;re reviewing your documents</p>
            <p className="mt-1 text-sm leading-relaxed text-foreground-muted">
              Submitted {submittedAt ? dateFormat.format(new Date(submittedAt)) : "just now"}. Most reviews finish within
              72 hours.
            </p>
          </div>
        </div>
      ) : (
        <>
          {status === "rejected" && (
            <div className="mb-4 rounded-2xl border border-red-400/40 bg-red-400/5 p-5">
              <p className="font-heading text-base font-bold text-foreground">Your last request wasn&apos;t approved</p>
              <p className="mt-1 text-sm leading-relaxed text-foreground-muted">
                {note || "Send clearer photos and try again."}
              </p>
            </div>
          )}
          <ol className="flex flex-col gap-3">
            {uploads.map((item, i) => (
              <UploadStep key={item.key} item={item} index={i} />
            ))}
            <CraftStep works={craftWorks} />
          </ol>

          <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-xs text-foreground-muted">
              <ShieldCheck size={15} className="flex-shrink-0 text-gold" />
              Your ID and studio photo are stored privately and never shown on your profile.
            </p>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!ready || submitting}
              className="flex-shrink-0 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Submitting…" : "Submit for review"}
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-3 text-xs text-red-400">
              {error}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function StepShell({
  done,
  icon: Icon,
  index,
  title,
  body,
  children,
}: {
  done: boolean;
  icon: typeof IdCard;
  index: number;
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <li className={cn("rounded-2xl border bg-surface p-5", done ? "border-border" : "border-border-subtle")}>
      <div className="flex gap-4">
        <span
          className={cn(
            "flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border",
            done ? "border-accent bg-accent text-white" : "border-border text-foreground-muted"
          )}
          aria-hidden
        >
          {done ? <Check size={16} strokeWidth={3} /> : <Icon size={16} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-base font-bold text-foreground">
            <span className="sr-only">Step {index + 1}: </span>
            {title}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-foreground-muted">{body}</p>
          {children}
        </div>
      </div>
    </li>
  );
}

function UploadStep({ item, index }: { item: (typeof uploads)[number]; index: number }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const doc = useVerificationStore((s) => s.documents[item.key]);
  const upload = useVerificationStore((s) => s.upload);
  const remove = useVerificationStore((s) => s.remove);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!item.accept.split(",").includes(file.type)) return setError(`That file type isn't accepted. Use a ${item.acceptLabel}.`);
    setError(null);
    setUploading(true);
    try {
      // Photos are shrunk (and stripped of location data) before upload; PDFs go as they are.
      const body = file.type === "application/pdf" ? file : await resizeImageToBlob(file, 2000, 0.85);
      if (body.size > MAX_BYTES) return setError("That file is too large. Use one under 4MB.");
      const name = file.type === "application/pdf" ? file.name : file.name.replace(/\.\w+$/, "") + ".jpg";
      setError(await upload(item.key, body, name));
    } catch {
      setError("Couldn't read that file. Try another.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <StepShell done={Boolean(doc)} icon={item.icon} index={index} title={item.title} body={item.body}>
      <input ref={inputRef} type="file" accept={item.accept} onChange={handleChange} className="hidden" />
      {doc ? (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-background px-3.5 py-2.5">
          <span className="flex min-w-0 items-center gap-2 text-sm text-foreground">
            <FileCheck2 size={15} className="flex-shrink-0 text-emerald-400" />
            <span className="truncate">{doc.name}</span>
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
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-border px-4 py-2.5 text-sm font-bold text-foreground transition-colors hover:border-accent/60 disabled:opacity-60"
        >
          <Paperclip size={15} className="text-gold" />
          {uploading ? "Uploading…" : "Choose file"}
          {!uploading && <span className="font-medium text-foreground-subtle">, {item.acceptLabel}</span>}
        </button>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-400">
          {error}
        </p>
      )}
    </StepShell>
  );
}

function CraftStep({ works }: { works: CraftWork[] }) {
  const craftWorkId = useVerificationStore((s) => s.craftWorkId);
  const setCraftWork = useVerificationStore((s) => s.setCraftWork);
  const chosen = works.some((w) => w.id === craftWorkId);

  return (
    <StepShell
      done={chosen}
      icon={Video}
      index={2}
      title="Proof-of-Craft video"
      body="Pick one of your published works whose Proof-of-Craft video shows you making it, face and hands visible."
    >
      {works.length === 0 ? (
        <p className="mt-3 text-sm text-foreground-muted">
          None of your published works has a video yet.{" "}
          <Link href="/dashboard/portfolio/new" className="font-bold text-accent hover:text-accent-hover">
            Add a work with a video
          </Link>
          , then come back.
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {works.map((w) => (
            <li key={w.id}>
              <button
                type="button"
                onClick={() => setCraftWork(w.id)}
                aria-pressed={craftWorkId === w.id}
                className={cn(
                  "w-full overflow-hidden rounded-xl border text-left transition-colors",
                  craftWorkId === w.id ? "border-accent" : "border-border hover:border-accent/60"
                )}
              >
                <span className="relative block aspect-[4/3] bg-surface-raised">
                  <Image src={w.imageUrl} alt="" fill sizes="200px" className="object-cover" />
                </span>
                <span className="block truncate px-2.5 py-2 text-xs font-bold text-foreground">{w.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </StepShell>
  );
}
