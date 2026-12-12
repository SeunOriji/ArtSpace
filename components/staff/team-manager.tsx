"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addModerator, removeModerator } from "@/app/actions/staff";

export interface TeamMember {
  userId: string;
  username: string;
  name: string;
  role: "owner" | "moderator";
  since: string | null;
}
export interface TeamLogEntry {
  action: "added" | "removed";
  at: string;
  actor: string;
  target: string;
}

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function TeamManager({ members, log }: { members: TeamMember[]; log: TeamLogEntry[] }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function add(e: FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const result = await addModerator(username);
      if (!result.ok) return setError(result.error);
      setUsername("");
      router.refresh();
    });
  }

  function remove(m: TeamMember) {
    if (!window.confirm(`Remove @${m.username} from staff? They lose access straight away.`)) return;
    setError(null);
    start(async () => {
      const result = await removeModerator(m.userId);
      if (!result.ok) setError(result.error);
      else router.refresh();
    });
  }

  return (
    <>
      <form onSubmit={add} className="mt-8 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="new-moderator" className="sr-only">Username of the person to add</label>
        <input
          id="new-moderator"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Their ArtSpace username"
          autoComplete="off"
          className="w-full flex-1 rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-accent"
        />
        <button
          type="submit"
          disabled={pending || !username.trim()}
          className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-background transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          Add moderator
        </button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}

      <h2 className="mt-10 font-heading text-lg font-bold text-foreground">
        Staff <span className="text-foreground-subtle">({members.length})</span>
      </h2>
      <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
        {members.map((m) => (
          <li key={`${m.role}-${m.userId}`} className="flex items-center gap-3 px-5 py-3 text-sm">
            <div className="min-w-0 flex-1">
              <Link href={`/u/${m.username}`} className="font-bold text-foreground hover:text-accent">
                {m.name} <span className="font-normal text-foreground-subtle">@{m.username}</span>
              </Link>
              <p className="text-xs text-foreground-muted">
                {m.role === "owner" ? "Owner. Set in Vercel, so it can't be removed here." : `Moderator since ${date.format(new Date(m.since!))}`}
              </p>
            </div>
            {m.role === "moderator" && (
              <button
                type="button"
                disabled={pending}
                onClick={() => remove(m)}
                className="rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-foreground-muted transition-colors hover:border-red-500/40 hover:text-red-400 disabled:opacity-60"
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>

      {log.length > 0 && (
        <>
          <h2 className="mt-10 font-heading text-lg font-bold text-foreground">Recent changes</h2>
          <ul className="mt-3 space-y-1.5 text-sm text-foreground-muted">
            {log.map((l, i) => (
              <li key={i}>
                <span className="text-foreground-subtle">{date.format(new Date(l.at))}</span> @{l.actor} {l.action} @{l.target}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
