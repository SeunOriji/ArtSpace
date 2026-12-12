"use client";

import { useEffect, useState } from "react";
import { getMatureChoice, setMatureChoice } from "@/app/actions/mature";

/** Settings: confirm you're 18 or older to see Mature Content (Terms 5.3). */
export function MatureChoice() {
  const [on, setOn] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getMatureChoice().then(setOn, () => setOn(false));
  }, []);

  async function toggle() {
    if (on === null || busy) return;
    const next = !on;
    if (next && !window.confirm("Show Mature Content? You're confirming that you are 18 or older.")) return;
    setBusy(true);
    setError(null);
    const result = await setMatureChoice(next);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setOn(next);
  }

  return (
    <section className="mt-8 rounded-2xl border border-border bg-surface p-5">
      <h2 className="font-heading text-base font-bold text-foreground">Mature Content</h2>
      <p className="mt-1 text-sm text-foreground-muted">
        Some artists mark work with artistic nudity or graphic themes as Mature. It stays hidden unless you confirm you are 18 or older and turn this on.
      </p>
      <div className="mt-4 flex items-center justify-between gap-4">
        <span className="text-sm text-foreground">I&apos;m 18 or older and want to see Mature Content</span>
        <button
          type="button"
          role="switch"
          aria-checked={on === true}
          aria-label="Show Mature Content"
          disabled={on === null || busy}
          onClick={toggle}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${on ? "bg-accent" : "bg-surface-overlay"}`}
        >
          <span className={`absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white transition-all ${on ? "left-[23px]" : "left-[3px]"}`} />
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
    </section>
  );
}
