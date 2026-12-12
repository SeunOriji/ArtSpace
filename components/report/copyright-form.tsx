"use client";

import { useActionState } from "react";
import { submitCopyrightNotice, type CopyrightState } from "@/app/actions/reports";

const field =
  "mt-1.5 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-accent";
const label = "block text-sm font-semibold text-foreground";

export function CopyrightForm() {
  const [state, action, pending] = useActionState<CopyrightState, FormData>(submitCopyrightNotice, { ok: false });

  if (state.ok) {
    return (
      <div role="status" className="mt-10 rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-heading text-xl font-bold text-foreground">We&apos;ve received your notice</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-foreground-muted">
          Your reference is <strong className="text-foreground">{state.reference}</strong>. We&apos;ve emailed you a receipt. A
          reviewer will check the notice and act on it within 48 hours.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="mt-10 flex flex-col gap-5">
      <div>
        <label htmlFor="name" className={label}>Your full name</label>
        <input id="name" name="name" required maxLength={120} autoComplete="name" className={field} />
      </div>
      <div>
        <label htmlFor="email" className={label}>Email address</label>
        <input id="email" name="email" type="email" required maxLength={200} autoComplete="email" className={field} />
      </div>
      <div>
        <label htmlFor="address" className={label}>Postal address</label>
        <input id="address" name="address" required maxLength={300} autoComplete="street-address" className={field} />
      </div>
      <div>
        <label htmlFor="link" className={label}>Link to the content on ArtSpace</label>
        <input id="link" name="link" required maxLength={500} placeholder="https://…/works/…" className={field} />
      </div>
      <div>
        <label htmlFor="description" className={label}>Your work, and how it was copied</label>
        <textarea id="description" name="description" required minLength={20} maxLength={2000} rows={5} className={`${field} resize-y`} />
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="sr-only">Statements</legend>
        <label className="flex items-start gap-3 text-sm text-foreground-muted">
          <input type="checkbox" name="goodFaith" required className="mt-0.5 h-4 w-4 accent-accent" />
          I believe in good faith that this use is not authorised by me, by the rights holder or by law.
        </label>
        <label className="flex items-start gap-3 text-sm text-foreground-muted">
          <input type="checkbox" name="accurate" required className="mt-0.5 h-4 w-4 accent-accent" />
          This notice is accurate, and I am the rights holder or authorised to act for them.
        </label>
      </fieldset>
      <div>
        <label htmlFor="signature" className={label}>Signature <span className="font-normal text-foreground-subtle">(type your full name)</span></label>
        <input id="signature" name="signature" required maxLength={120} className={field} />
      </div>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-background transition-colors hover:bg-accent-hover disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send notice"}
      </button>
    </form>
  );
}
