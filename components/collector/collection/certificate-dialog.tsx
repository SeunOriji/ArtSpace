"use client";

import { useState } from "react";
import Image from "next/image";
import { BadgeCheck, Check, Copy } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CollectionPiece } from "@/hooks/use-collection";
import { formatNaira } from "@/lib/utils";

const dateFormat = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "long", year: "numeric" });

export function CertificateDialog({
  piece,
  onOpenChange,
}: {
  piece: CollectionPiece | null;
  onOpenChange: (open: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!piece) return;
    try {
      await navigator.clipboard.writeText(piece.certificateNo);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable (e.g. insecure context); the number stays visible to copy by hand.
    }
  }

  return (
    <Dialog open={piece !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        {piece && (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
              <div className="border-gradient rounded-2xl p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4 pr-10 sm:pr-0">
                  <span className="font-heading text-lg font-extrabold text-foreground">
                    Art<span className="text-accent">Space</span>
                  </span>
                  <span className="flex items-center gap-1.5 rounded-full border border-gold/40 px-2.5 py-1 text-[11px] font-bold text-gold">
                    <BadgeCheck size={13} />
                    Verified original
                  </span>
                </div>

                <DialogTitle className="mt-7 text-2xl sm:text-3xl">Certificate of authenticity</DialogTitle>
                <DialogDescription className="mt-2 max-w-md leading-relaxed">
                  This certifies that the work below is an original by the named artist, verified by ArtSpace
                  against a Proof-of-Craft video recorded while it was made.
                </DialogDescription>

                <div className="mt-7 flex flex-col gap-6 sm:flex-row">
                  <div className="relative aspect-[4/5] w-full flex-shrink-0 overflow-hidden rounded-lg border border-border bg-surface-overlay sm:w-36">
                    {piece.image && (
                      <Image src={piece.image} alt={piece.title} fill sizes="(min-width: 640px) 144px, 90vw" className="object-cover" />
                    )}
                  </div>
                  <dl className="grid flex-1 grid-cols-2 gap-x-5 gap-y-4 text-sm">
                    <CertField label="Work" value={piece.title} wide />
                    <CertField label="Artist" value={piece.artist} />
                    <CertField label="Medium" value={piece.mediumLabel} />
                    <CertField label="Edition" value={piece.edition} />
                    <CertField label="Made in" value={piece.city ?? "—"} />
                    <CertField label="Acquired" value={dateFormat.format(new Date(piece.acquiredAt))} />
                    <CertField label="Price paid" value={formatNaira(piece.price)} />
                  </dl>
                </div>

                <div className="mt-8 grid grid-cols-2 gap-6 border-t border-border pt-5">
                  <div>
                    <p className="font-heading text-base font-bold text-foreground">{piece.artist}</p>
                    <p className="mt-0.5 text-xs text-foreground-subtle">Artist</p>
                  </div>
                  <div className="text-right">
                    <p className="font-heading text-base font-bold tabular-nums text-gold">{piece.certificateNo}</p>
                    <p className="mt-0.5 text-xs text-foreground-subtle">Certificate number</p>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-2 text-sm font-bold text-foreground-muted transition-colors hover:text-foreground"
              >
                {copied ? <Check size={15} className="text-emerald-400" /> : <Copy size={15} />}
                {copied ? "Copied" : "Copy certificate number"}
              </button>
              <DialogClose asChild>
                <button
                  type="button"
                  className="rounded-xl border border-border px-5 py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-surface-overlay"
                >
                  Close
                </button>
              </DialogClose>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CertField({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : undefined}>
      <dt className="text-xs text-foreground-subtle">{label}</dt>
      <dd className="mt-0.5 font-semibold text-foreground">{value}</dd>
    </div>
  );
}
