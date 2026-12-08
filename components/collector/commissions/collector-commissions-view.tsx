"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Info, Palette } from "lucide-react";
import { CollectorPageHeader } from "@/components/collector/collector-page-header";
import { cn, formatNaira } from "@/lib/utils";
import {
  useCollectorCommissionsStore,
  type CollectorCommission,
} from "@/store/collector-commissions.store";

export function CollectorCommissionsView() {
  const loaded = useCollectorCommissionsStore((s) => s.loaded);
  const commissions = useCollectorCommissionsStore((s) => s.commissions);

  const quotes = commissions.filter((c) => c.status === "quote-received");
  const active = commissions.filter((c) => c.status === "active");
  const waiting = commissions.filter((c) => c.status === "awaiting-quote");
  const completed = commissions.filter((c) => c.status === "completed");
  const hasAny = quotes.length + active.length + waiting.length + completed.length > 0;

  return (
    <div className="mx-auto max-w-[980px] px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
      <CollectorPageHeader
        title="My Commissions"
        description="Work you've asked artists to make for you, from their quote to the finished piece."
        actions={
          <Link
            href="/collector/messages"
            className="rounded-xl border border-border px-4 py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-surface-raised"
          >
            Message an artist
          </Link>
        }
      />

      {!loaded ? (
        <p className="py-16 text-center text-sm text-foreground-subtle">Loading your commissions…</p>
      ) : !hasAny ? (
        <EmptyCommissions />
      ) : (
        <div className="flex flex-col gap-10">
          {quotes.length > 0 && (
            <Section id="quotes" title="Needs your answer">
              {quotes.map((c) => (
                <QuoteCard key={c.id} commission={c} />
              ))}
            </Section>
          )}
          {active.length > 0 && (
            <Section id="active" title="In progress">
              {active.map((c) => (
                <ActiveCard key={c.id} commission={c} />
              ))}
            </Section>
          )}
          {waiting.length > 0 && (
            <Section id="waiting" title="Waiting for a quote">
              {waiting.map((c) => (
                <RequestCard key={c.id} commission={c} />
              ))}
            </Section>
          )}
          {completed.length > 0 && (
            <Section id="completed" title="Completed">
              <ul className="divide-y divide-border-subtle rounded-2xl border border-border bg-surface">
                {completed.map((c) => (
                  <li key={c.id} className="flex items-center gap-4 px-4 py-3.5">
                    <ArtistAvatar initials={c.artistInitials} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-foreground">{c.title}</p>
                      <p className="truncate text-xs text-foreground-subtle">{c.artist}</p>
                    </div>
                    <div className="flex-shrink-0 text-right">
                      <p className="font-heading text-sm font-extrabold text-foreground">{formatNaira(c.quote?.total ?? 0)}</p>
                      <p className="text-xs text-foreground-subtle">Finished {c.completedLabel}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      )}
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`commissions-${id}`}>
      <h2 id={`commissions-${id}`} className="mb-3 font-heading text-lg font-extrabold text-foreground">
        {title}
      </h2>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

function ArtistAvatar({ initials }: { initials: string }) {
  return (
    <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-surface-overlay font-heading text-xs font-extrabold text-gold">
      {initials}
    </span>
  );
}

function CommissionHeading({ commission, aside }: { commission: CollectorCommission; aside?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <ArtistAvatar initials={commission.artistInitials} />
      <div className="min-w-0 flex-1">
        <h3 className="font-heading text-base font-bold text-foreground">{commission.title}</h3>
        <p className="text-xs text-foreground-subtle">
          {commission.artist}, {commission.requestedLabel.charAt(0).toLowerCase() + commission.requestedLabel.slice(1)}
        </p>
      </div>
      {aside}
    </div>
  );
}

/** Runs a store action, tracking whether it's busy and any error to show. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(task: () => Promise<string | null>) {
    setBusy(true);
    setError(null);
    setError(await task());
    setBusy(false);
  }
  return { busy, error, run };
}

function ActionError({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="mt-3 text-xs text-red-400">
      {error}
    </p>
  ) : null;
}

function QuoteCard({ commission }: { commission: CollectorCommission }) {
  const acceptQuote = useCollectorCommissionsStore((s) => s.acceptQuote);
  const declineQuote = useCollectorCommissionsStore((s) => s.declineQuote);
  const { busy, error, run } = useAction();
  const quote = commission.quote;
  if (!quote) return null;
  const deposit = Math.round((quote.total * quote.depositPercent) / 100);

  return (
    <article className="rounded-2xl border border-accent/60 bg-surface p-5">
      <CommissionHeading
        commission={commission}
        aside={<p className="flex-shrink-0 font-heading text-lg font-extrabold text-accent">{formatNaira(quote.total)}</p>}
      />
      <p className="mt-4 text-sm leading-relaxed text-foreground-muted">{quote.note}</p>

      <dl className="mt-4 grid grid-cols-2 gap-4 rounded-xl border border-border-subtle bg-background p-4 text-sm sm:grid-cols-4">
        <QuoteFact label="Deposit" value={`${formatNaira(deposit)} (${quote.depositPercent}%)`} />
        <QuoteFact label="Due on approval" value={formatNaira(quote.total - deposit)} />
        <QuoteFact label="Delivery by" value={quote.deliveryLabel} />
        <QuoteFact label="Revisions" value={`${quote.revisionsIncluded} included`} />
      </dl>

      <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-xs text-foreground-subtle">
          <Info size={14} className="flex-shrink-0 text-gold" />
          Online payment isn&apos;t switched on yet. Agree how to pay with the artist in Messages.
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => declineQuote(commission.id))}
            className="flex-1 rounded-xl border border-border px-4 py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-surface-raised sm:flex-none"
          >
            Decline
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => acceptQuote(commission.id))}
            className="flex-1 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-60 sm:flex-none"
          >
            Accept quote
          </button>
        </div>
      </div>
      <ActionError error={error} />
    </article>
  );
}

function QuoteFact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-foreground-subtle">{label}</dt>
      <dd className="mt-0.5 font-semibold text-foreground">{value}</dd>
    </div>
  );
}

function ActiveCard({ commission }: { commission: CollectorCommission }) {
  const approveStage = useCollectorCommissionsStore((s) => s.approveStage);
  const { busy, error, run } = useAction();
  const stages = commission.stages ?? [];
  const current = stages.find((s) => s.status === "current");
  const firstName = commission.artist.split(" ")[0];

  return (
    <article className="rounded-2xl border border-border bg-surface p-5">
      <CommissionHeading
        commission={commission}
        aside={
          commission.quote && (
            <p className="flex-shrink-0 text-right">
              <span className="block font-heading text-base font-extrabold text-foreground">
                {formatNaira(commission.quote.total)}
              </span>
              <span className="text-xs text-foreground-subtle">Due {commission.quote.deliveryLabel}</span>
            </p>
          )
        }
      />

      <ol className="mt-5 flex flex-col">
        {stages.map((stage, i) => {
          const last = i === stages.length - 1;
          return (
            <li key={stage.id} className="relative flex gap-3.5 pb-5 last:pb-0">
              {!last && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute left-[11px] top-7 h-[calc(100%-1.5rem)] w-px",
                    stage.status === "done" ? "bg-accent" : "bg-border"
                  )}
                />
              )}
              <span
                className={cn(
                  "relative z-10 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border text-[11px] font-extrabold",
                  stage.status === "done" && "border-accent bg-accent text-white",
                  stage.status === "current" && "border-accent bg-background text-accent",
                  stage.status === "upcoming" && "border-border bg-background text-foreground-subtle"
                )}
                aria-hidden
              >
                {stage.status === "done" ? <Check size={12} strokeWidth={3} /> : i + 1}
              </span>
              <div className="min-w-0 pt-0.5" aria-current={stage.status === "current" ? "step" : undefined}>
                <p
                  className={cn(
                    "text-sm font-bold",
                    stage.status === "upcoming" ? "text-foreground-subtle" : "text-foreground"
                  )}
                >
                  {stage.label}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">{stage.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
        {current?.collectorAction ? (
          <>
            <p className="text-xs text-foreground-muted">{firstName} is waiting on you.</p>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => approveStage(commission.id))}
              className="rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              {current.collectorAction}
            </button>
          </>
        ) : (
          <>
            <p className="text-xs text-foreground-muted">Nothing needed from you right now. {firstName} will post the next update.</p>
            <Link
              href={`/collector/messages?with=${encodeURIComponent(commission.artistUsername)}`}
              className="text-sm font-bold text-accent hover:text-accent-hover"
            >
              Message {firstName}
            </Link>
          </>
        )}
      </div>
      <ActionError error={error} />
    </article>
  );
}

function RequestCard({ commission }: { commission: CollectorCommission }) {
  const withdrawRequest = useCollectorCommissionsStore((s) => s.withdrawRequest);
  const { busy, error, run } = useAction();

  return (
    <article className="rounded-2xl border border-dashed border-border bg-surface p-5">
      <CommissionHeading commission={commission} />
      <p className="mt-3 text-sm leading-relaxed text-foreground-muted">{commission.brief}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-foreground-subtle">Your budget: {commission.budgetLabel}</p>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => withdrawRequest(commission.id))}
          className="text-sm font-bold text-foreground-muted transition-colors hover:text-foreground"
        >
          Withdraw request
        </button>
      </div>
      <ActionError error={error} />
    </article>
  );
}

function EmptyCommissions() {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-overlay text-gold">
        <Palette size={20} />
      </span>
      <p className="mt-4 font-heading text-lg font-extrabold text-foreground">No commissions yet</p>
      <p className="mt-1.5 max-w-sm text-sm text-foreground-muted">
        Ask an artist to make something just for you: open their profile from any of their works and choose Request a commission.
        Their quote shows up here.
      </p>
      <Link
        href="/collector/marketplace"
        className="mt-5 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
      >
        Browse the marketplace
      </Link>
    </div>
  );
}
