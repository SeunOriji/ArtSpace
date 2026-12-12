"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { decideAppealAction, recordCounterNoticeSent, recordCourtProceedings, recordEmailAppeal } from "@/app/actions/staff";

export interface AppealItem {
  id: string;
  status: "open" | "upheld" | "rejected";
  message: string;
  createdAt: string;
  decidedAt: string | null;
  decisionNote: string;
  person: { name: string; username: string; state: string };
  original: { kind: string; categoryLabel: string; note: string; decidedAt: string };
  mine: boolean;
  iDecidedOriginal: boolean;
}

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function AppealCard({ appeal: a }: { appeal: AppealItem }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const open = a.status === "open";
  const blocked = a.mine ? "This appeal is yours, so another staff member has to decide it." : a.iDecidedOriginal ? "You made the original decision, so another reviewer has to decide this appeal." : null;

  function decide(decision: "uphold" | "reject") {
    setError(null);
    start(async () => {
      const result = await decideAppealAction(a.id, decision, note);
      if (!result.ok) return setError(result.error);
      if (result.warning) window.alert(result.warning);
      router.refresh();
    });
  }

  return (
    <article className="rounded-2xl border border-border bg-surface p-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-heading text-base font-bold text-foreground">
          <Link href={`/u/${a.person.username}`} className="hover:text-accent">
            {a.person.name} <span className="font-normal text-foreground-subtle">@{a.person.username}</span>
          </Link>
          {a.person.state !== "active" && <span className="ml-2 text-xs font-semibold text-red-400">{a.person.state}</span>}
        </p>
        <p className="text-xs text-foreground-subtle">Sent {date.format(new Date(a.createdAt))}</p>
      </header>
      <p className="mt-3 text-sm text-foreground-muted">
        Original decision, {date.format(new Date(a.original.decidedAt))}: <span className="font-semibold text-foreground">{a.original.categoryLabel}</span>
        {a.original.note && <> — “{a.original.note}”</>}
      </p>
      <p className="mt-3 whitespace-pre-line rounded-xl bg-surface-raised px-3.5 py-3 text-sm text-foreground">{a.message}</p>

      {open ? (
        blocked ? (
          <p className="mt-3 rounded-xl bg-surface-raised px-3.5 py-2.5 text-sm text-foreground-muted">{blocked}</p>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            <label htmlFor={`note-${a.id}`} className="text-sm font-semibold text-foreground">
              Your note <span className="font-normal text-foreground-subtle">(the person sees it)</span>
            </label>
            <textarea
              id={`note-${a.id}`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={1000}
              className="w-full resize-y rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-accent"
            />
            {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={pending}
                onClick={() => decide("uphold")}
                className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-background transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                Uphold: reverse the decision
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => decide("reject")}
                className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised disabled:opacity-60"
              >
                Reject: decision stands
              </button>
            </div>
          </div>
        )
      ) : (
        <p className="mt-3 text-sm text-foreground-muted">
          <span className="font-semibold text-foreground">{a.status === "upheld" ? "Upheld" : "Rejected"}</span>
          {a.decidedAt && <> {date.format(new Date(a.decidedAt))}</>}: “{a.decisionNote}”
        </p>
      )}
    </article>
  );
}

export function EmailAppealForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const result = await recordEmailAppeal(username, message);
      if (!result.ok) return setError(result.error);
      setUsername("");
      setMessage("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="mt-3 flex max-w-xl flex-col gap-2">
      <input
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="Their ArtSpace username"
        autoComplete="off"
        className="rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-accent"
      />
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={4}
        placeholder="What they wrote in their email"
        className="resize-y rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-accent"
      />
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={pending || !username.trim() || message.trim().length < 10}
        className="self-start rounded-xl bg-accent px-4 py-2 text-sm font-bold text-background transition-colors hover:bg-accent-hover disabled:opacity-60"
      >
        Record appeal
      </button>
    </form>
  );
}

export function CounterNoticeRow(props: {
  id: string;
  username: string;
  name: string;
  email: string;
  address: string;
  statement: string;
  claimant: string;
  restoreAfter: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>, confirm?: string) {
    if (confirm && !window.confirm(confirm)) return;
    setError(null);
    start(async () => {
      const result = await fn();
      if (!result.ok) return setError(result.error);
      router.refresh();
    });
  }

  return (
    <article className="rounded-2xl border border-border bg-surface p-5 text-sm">
      <p className="font-semibold text-foreground">
        <Link href={`/u/${props.username}`} className="hover:text-accent">
          @{props.username}
        </Link>{" "}
        <span className="font-normal text-foreground-muted">
          ({props.name}, {props.email})
        </span>
      </p>
      <p className="mt-2 whitespace-pre-line rounded-xl bg-surface-raised px-3.5 py-3 text-foreground">{props.statement}</p>
      {props.restoreAfter ? (
        <p className="mt-2 text-foreground-muted">
          Comes back on {new Date(props.restoreAfter).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.
        </p>
      ) : (
        <div className="mt-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-foreground">
          <p className="font-semibold">The claimant hasn&apos;t been told yet, so the work stays down.</p>
          <p className="mt-1 text-foreground-muted">
            Forward this counter-notice to the person who sent the notice ({props.claimant || "their details are missing"}): {props.name}, {props.address}, {props.email}.
            Then start the 14 days.
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => recordCounterNoticeSent(props.id))}
            className="mt-2 rounded-xl bg-accent px-4 py-2 font-bold text-background transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            I&apos;ve forwarded it: start the 14 days
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-red-400">{error}</p>}
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => recordCourtProceedings(props.id), "Record that the claimant has started court proceedings? The work will stay down.")}
        className="mt-3 rounded-xl border border-border px-4 py-2 font-semibold text-foreground transition-colors hover:bg-surface-raised disabled:opacity-60"
      >
        Claimant started court proceedings
      </button>
    </article>
  );
}
