"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Palette } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { requestCommission } from "@/app/actions/commissions";
import { useCollectorCommissionsStore } from "@/store/collector-commissions.store";

interface Props {
  artistUsername: string;
  artistName: string;
  /** From the artist's commission settings. */
  turnaroundLabel?: string;
  termsText?: string;
  className: string;
}

const field =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition focus:border-accent placeholder:text-foreground-subtle";

/** Opens a short form for a collector to ask an artist for a commission. */
export function RequestCommissionButton({ artistUsername, artistName, turnaroundLabel, termsText, className }: Props) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [brief, setBrief] = useState("");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [neededBy, setNeededBy] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const firstName = artistName.split(" ")[0];

  const naira = (v: string) => {
    const n = Number(v.replace(/[,\s₦]/g, ""));
    return v.trim() === "" ? null : Number.isFinite(n) ? Math.round(n) : NaN;
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const min = naira(budgetMin);
    const max = naira(budgetMax);
    if (Number.isNaN(min) || Number.isNaN(max)) return setError("Budget must be a number of naira.");
    setSending(true);
    setError(null);
    try {
      const result = await requestCommission({ artistUsername, title, brief, budgetMin: min, budgetMax: max, neededBy: neededBy || null });
      if (!result.ok) return setError(result.error);
      setSent(true);
      void useCollectorCommissionsStore.getState().load().catch(() => {});
    } catch {
      setError("Couldn't send the request. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next && sent) {
      setSent(false);
      setTitle("");
      setBrief("");
      setBudgetMin("");
      setBudgetMax("");
      setNeededBy("");
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        <Palette size={15} className="text-gold" />
        Request a commission
      </button>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>{sent ? "Request sent" : `Ask ${firstName} for a commission`}</DialogTitle>
            <DialogDescription>
              {sent
                ? `${firstName} will reply with a quote, or a question in Messages.`
                : `Describe what you'd like. ${firstName} replies with a quote you can accept or decline.`}
            </DialogDescription>
          </DialogHeader>
          {sent ? (
            <div className="flex flex-wrap gap-2 px-6 py-5 sm:px-7">
              <Link
                href="/collector/commissions"
                className="rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
              >
                See your commissions
              </Link>
              <button
                type="button"
                onClick={() => handleOpenChange(false)}
                className="rounded-xl border border-border px-4 py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-surface-raised"
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5 sm:px-7">
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
                  What should it be called?
                  <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required placeholder="A portrait of my grandmother" className={field} />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
                  Describe it
                  <textarea
                    value={brief}
                    onChange={(e) => setBrief(e.target.value)}
                    maxLength={2000}
                    required
                    rows={5}
                    placeholder="Size, medium, colours, where it will hang, and anything else that matters."
                    className={field}
                  />
                </label>
                <fieldset className="flex flex-col gap-1.5">
                  <legend className="mb-1.5 text-sm font-semibold text-foreground">Budget in naira (optional)</legend>
                  <div className="flex items-center gap-2">
                    <input value={budgetMin} onChange={(e) => setBudgetMin(e.target.value)} inputMode="numeric" placeholder="From" aria-label="Lowest budget" className={field} />
                    <span className="text-foreground-subtle">to</span>
                    <input value={budgetMax} onChange={(e) => setBudgetMax(e.target.value)} inputMode="numeric" placeholder="Up to" aria-label="Highest budget" className={field} />
                  </div>
                </fieldset>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
                  Needed by (optional)
                  <input type="date" min={today} value={neededBy} onChange={(e) => setNeededBy(e.target.value)} className={field} />
                </label>
                {(turnaroundLabel || termsText) && (
                  <p className="rounded-xl border border-border-subtle bg-background p-3.5 text-xs leading-relaxed text-foreground-muted">
                    {turnaroundLabel && <>Usual turnaround: {turnaroundLabel}. </>}
                    {termsText}
                  </p>
                )}
                {error && (
                  <p role="alert" className="text-xs text-red-400">
                    {error}
                  </p>
                )}
              </div>
              <div className="flex flex-none justify-end gap-2.5 border-t border-border bg-surface-raised px-6 py-4 sm:px-7">
                <button
                  type="button"
                  onClick={() => handleOpenChange(false)}
                  className="rounded-xl border border-border px-4 py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-surface-overlay"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
                >
                  {sending ? "Sending…" : "Send request"}
                </button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
