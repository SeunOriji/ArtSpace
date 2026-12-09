"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteEvent, setEventStatus } from "@/app/actions/events";
import { cn } from "@/lib/utils";
import { placesLeft, type EventItem } from "@/lib/events";

const STATUS: Record<EventItem["status"], { label: string; tone: string }> = {
  draft: { label: "Draft", tone: "text-foreground-subtle" },
  published: { label: "Listed", tone: "text-emerald-400" },
  cancelled: { label: "Cancelled", tone: "text-rose-400" },
};

/** The host's own events, with what they can do to each. */
export function MyEvents({ events }: { events: EventItem[] }) {
  if (events.length === 0) return null;
  return (
    <section className="mb-7">
      <h2 className="mb-3 font-heading text-lg font-extrabold text-foreground">Your events</h2>
      <ul className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface">
        {events.map((e) => (
          <MyEventRow key={e.id} event={e} />
        ))}
      </ul>
    </section>
  );
}

function MyEventRow({ event: e }: { event: EventItem }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const left = placesLeft(e);
  const status = STATUS[e.status];

  function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const r = await action();
      if (!r.ok) setError(r.error ?? "Something went wrong. Try again.");
      else {
        setConfirming(false);
        router.refresh();
      }
    });
  }

  const button =
    "rounded-lg border border-border px-3 py-1.5 text-xs font-bold text-foreground transition-colors hover:bg-surface-overlay disabled:opacity-50";

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5">
      <span className="flex w-10 flex-shrink-0 flex-col items-center">
        <span className="font-heading text-lg font-extrabold leading-none text-foreground">{e.day}</span>
        <span className="text-[10px] font-semibold uppercase text-foreground-subtle">{e.month}</span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-foreground">{e.title}</p>
        <p className="truncate text-xs text-foreground-subtle">
          <span className={cn("font-semibold", status.tone)}>{status.label}</span>
          {e.status === "published" && (
            <>
              {" · "}
              {e.taken} {e.taken === 1 ? "place" : "places"} reserved
              {left !== null && `, ${left} left`}
            </>
          )}
        </p>
        {error && (
          <p role="alert" className="mt-1 text-xs text-red-400">
            {error}
          </p>
        )}
      </div>
      <div className="flex flex-shrink-0 items-center gap-2">
        {e.status === "draft" && (
          <button type="button" disabled={pending} onClick={() => run(() => setEventStatus(e.id, "published"))} className={button}>
            Publish
          </button>
        )}
        {e.status === "published" &&
          (confirming ? (
            <>
              <button
                type="button"
                disabled={pending}
                onClick={() => run(() => setEventStatus(e.id, "cancelled"))}
                className="rounded-lg bg-rose-500/90 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-500 disabled:opacity-50"
              >
                Cancel event
              </button>
              <button type="button" onClick={() => setConfirming(false)} className={button}>
                Keep it
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className={button}>
              Cancel…
            </button>
          ))}
        {e.status !== "published" && (
          <button type="button" disabled={pending} onClick={() => run(() => deleteEvent(e.id))} className={button}>
            Delete
          </button>
        )}
      </div>
    </li>
  );
}
