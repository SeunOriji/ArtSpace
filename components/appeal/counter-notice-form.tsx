"use client";

import { useActionState } from "react";
import { submitCounterNotice, type CounterState } from "@/app/actions/counter-notice";
import type { CopyrightDecision } from "@/lib/counter-notice";

const field = "mt-1.5 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-accent";
const label = "block text-sm font-semibold text-foreground";
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

export function CounterNoticeForm({ decisions }: { decisions: CopyrightDecision[] }) {
  const [state, action, pending] = useActionState<CounterState, FormData>(submitCounterNotice, { ok: false });

  if (state.ok)
    return (
      <div role="status" className="mt-10 rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-heading text-xl font-bold text-foreground">Counter-notice sent</h2>
        <p className="mt-2 text-[15px] text-foreground-muted">
          {state.restoreAfter
            ? <>We&apos;ve passed it to the person who sent the notice. If nothing changes, your work comes back on {day.format(new Date(state.restoreAfter))}.</>
            : <>We couldn&apos;t email the person who sent the notice, so our team will pass it on by hand. Your work comes back 14 days after they have been told, unless they report court proceedings.</>}
        </p>
      </div>
    );
  if (decisions.length === 0)
    return (
      <p className="mt-10 rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-foreground-muted">
        There&apos;s no copyright takedown in the last 14 days that you can counter.
      </p>
    );

  return (
    <form action={action} className="mt-10 flex flex-col gap-5">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-foreground">Which takedown?</legend>
        <div className="flex flex-col gap-2">
          {decisions.map((d, i) => (
            <label key={d.reportId} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-3.5 py-3 text-sm hover:bg-surface-raised">
              <input type="radio" name="reportId" value={d.reportId} defaultChecked={i === 0} className="mt-1 accent-accent" />
              <span>
                <span className="block text-foreground">{d.details || "A copyright notice"}</span>
                <span className="block text-foreground-subtle">Removed {day.format(new Date(d.decidedAt))}. Counter by {day.format(new Date(d.counterBy))}.</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <p className="rounded-xl bg-surface-raised px-3.5 py-3 text-sm text-foreground-muted">
          Your name, postal address and email will be sent to the person who reported your work, so they can respond or take you to court. Only send this if you are willing to share them.
        </p>
        <label htmlFor="fullName" className={label}>Your full name</label>
        <input id="fullName" name="fullName" required maxLength={120} autoComplete="name" className={field} />
      </div>
      <div>
        <label htmlFor="address" className={label}>Postal address</label>
        <input id="address" name="address" required maxLength={300} autoComplete="street-address" className={field} />
      </div>
      <div>
        <label htmlFor="email" className={label}>Email address</label>
        <input id="email" name="email" type="email" required maxLength={200} autoComplete="email" className={field} />
      </div>
      <div>
        <label htmlFor="statement" className={label}>Why was it a mistake?</label>
        <textarea id="statement" name="statement" required minLength={10} maxLength={2000} rows={5} className={`${field} resize-y`} />
      </div>
      <label className="flex items-start gap-3 text-sm text-foreground-muted">
        <input type="checkbox" name="agree" required className="mt-0.5 h-4 w-4 accent-accent" />
        I believe in good faith that the work was removed by mistake, and I agree that the courts named in Section 16.1 of the Terms have jurisdiction.
      </label>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-background transition-colors hover:bg-accent-hover disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send counter-notice"}
      </button>
    </form>
  );
}
