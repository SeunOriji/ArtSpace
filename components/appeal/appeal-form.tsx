"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitAppeal } from "@/app/actions/appeals";
import type { AppealableDecision } from "@/lib/appeals";

const KIND: Record<string, string> = {
  work: "an artwork",
  comment: "a comment",
  post: "a post",
  message: "a message",
  profile: "your profile",
  copyright: "a copyright notice",
};
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

export function AppealForm({ decisions }: { decisions: AppealableDecision[] }) {
  const router = useRouter();
  const open = decisions.filter((d) => !d.appealed);
  const [reportId, setReportId] = useState(open[0]?.reportId ?? "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  if (decisions.length === 0)
    return (
      <p className="mt-10 rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-foreground-muted">
        There&apos;s no decision about your account in the last 14 days to appeal.
      </p>
    );
  if (sent)
    return (
      <div role="status" className="mt-10 rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-heading text-xl font-bold text-foreground">We&apos;ve got your appeal</h2>
        <p className="mt-2 text-[15px] text-foreground-muted">A different reviewer will read it. We&apos;ll email you the decision within 10 business days.</p>
      </div>
    );
  if (open.length === 0)
    return (
      <p className="mt-10 rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-foreground-muted">
        You&apos;ve already appealed every recent decision. Each one can be appealed once.
      </p>
    );

  function send() {
    setError(null);
    start(async () => {
      const result = await submitAppeal(reportId, message);
      if (!result.ok) return setError(result.error);
      setSent(true);
      router.refresh();
    });
  }

  return (
    <div className="mt-10 flex flex-col gap-5">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-foreground">Which decision?</legend>
        <div className="flex flex-col gap-2">
          {open.map((d) => (
            <label
              key={d.reportId}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 text-sm ${reportId === d.reportId ? "border-accent bg-accent/10" : "border-border hover:bg-surface-raised"}`}
            >
              <input type="radio" name="decision" checked={reportId === d.reportId} onChange={() => setReportId(d.reportId)} className="mt-1 accent-accent" />
              <span>
                <span className="font-semibold text-foreground">
                  {d.categoryLabel} ({KIND[d.kind] ?? "your account"})
                </span>
                <span className="block text-foreground-muted">Decided {day.format(new Date(d.decidedAt))}. Appeal by {day.format(new Date(d.appealBy))}.</span>
                {d.note && <span className="block text-foreground-subtle">The reviewer wrote: “{d.note}”</span>}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="appeal-message" className="mb-1.5 block text-sm font-semibold text-foreground">
          Why was it wrong?
        </label>
        <textarea
          id="appeal-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={6}
          maxLength={3000}
          className="w-full resize-y rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-accent"
        />
      </div>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <button
        type="button"
        disabled={pending}
        onClick={send}
        className="self-start rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-background transition-colors hover:bg-accent-hover disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send appeal"}
      </button>
    </div>
  );
}
