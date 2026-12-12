"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getBlockedPeople, unblockUser } from "@/app/actions/blocks";
import type { BlockedPerson } from "@/lib/blocks";

/** The people you've blocked, with a way to undo it. Shown in Settings. */
export function BlockedPeople() {
  const [people, setPeople] = useState<BlockedPerson[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getBlockedPeople().then(setPeople, () => setPeople([]));
  }, []);

  async function unblock(p: BlockedPerson) {
    setError(null);
    const result = await unblockUser(p.username);
    if (!result.ok) return setError(result.error);
    setPeople((list) => (list ?? []).filter((x) => x.userId !== p.userId));
  }

  return (
    <section className="mt-8 rounded-2xl border border-border bg-surface p-5">
      <h2 className="font-heading text-base font-bold text-foreground">Blocked people</h2>
      <p className="mt-1 text-sm text-foreground-muted">
        They can&apos;t see your work, follow, message or comment on you, and they aren&apos;t told. To block someone, open their profile.
      </p>
      {people === null ? null : people.length === 0 ? (
        <p className="mt-4 text-sm text-foreground-subtle">You haven&apos;t blocked anyone.</p>
      ) : (
        <ul className="mt-4 divide-y divide-border">
          {people.map((p) => (
            <li key={p.userId} className="flex items-center gap-3 py-2.5 text-sm">
              <Link href={`/u/${p.username}`} className="min-w-0 flex-1 truncate font-semibold text-foreground hover:text-accent">
                {p.name} <span className="font-normal text-foreground-subtle">@{p.username}</span>
              </Link>
              <button
                type="button"
                onClick={() => unblock(p)}
                className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:bg-surface-raised"
              >
                Unblock
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
    </section>
  );
}
