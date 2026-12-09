"use client";

import { useActionState, useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { checkUsername, updateProfile, type FormState } from "@/app/actions/profile";
import { normalizeUsername, usernameProblem, USERNAME_MAX } from "@/lib/username";

type Check = { status: "idle" | "checking" | "free" | "problem"; message?: string };

const inputClass =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground outline-none transition focus:border-accent";

/** Change username, display name and bio. The server makes sure no two people share a username. */
export function EditProfileDialog({
  username,
  displayName,
  bio,
  trigger,
}: {
  username: string;
  displayName: string;
  bio: string;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, saving] = useActionState<FormState, FormData>(updateProfile, { error: null });
  const [name, setName] = useState(username);
  const [check, setCheck] = useState<Check>({ status: "idle" });
  const [bioText, setBioText] = useState(bio);
  const [seenState, setSeenState] = useState(state);

  // Close after a successful save.
  if (state !== seenState) {
    setSeenState(state);
    if (state.ok) setOpen(false);
  }

  // Check availability shortly after typing stops.
  useEffect(() => {
    const normalized = normalizeUsername(name);
    if (!open || normalized === username) return;
    const problem = usernameProblem(normalized);
    if (problem) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await checkUsername(normalized);
      if (cancelled) return;
      setCheck(result.available ? { status: "free" } : { status: "problem", message: result.reason });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [name, open, username]);

  function handleOpenChange(next: boolean) {
    if (next) {
      setName(username);
      setBioText(bio);
      setCheck({ status: "idle" });
    }
    setOpen(next);
  }

  function handleNameChange(value: string) {
    setName(value);
    const normalized = normalizeUsername(value);
    const problem = normalized === username ? null : usernameProblem(normalized);
    setCheck(problem ? { status: "problem", message: problem } : normalized === username ? { status: "idle" } : { status: "checking" });
  }

  const blocked = check.status === "problem" || check.status === "checking";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form action={formAction} className="flex h-full min-h-0 flex-col">
          <DialogHeader>
            <DialogTitle>Edit profile</DialogTitle>
            <DialogDescription>Your username, name and bio are public.</DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6 sm:px-7">
            <div>
              <label htmlFor="profile-username" className="mb-2 block text-sm font-bold text-foreground">
                Username
              </label>
              <div className="flex items-center rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold focus-within:border-accent">
                <span className="text-foreground-subtle">@</span>
                <input
                  id="profile-username"
                  name="username"
                  value={name}
                  required
                  maxLength={USERNAME_MAX + 1}
                  autoComplete="off"
                  spellCheck={false}
                  aria-describedby="username-hint"
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-foreground outline-none"
                />
                {check.status === "checking" && <Loader2 size={15} className="animate-spin text-foreground-subtle" />}
                {check.status === "free" && <Check size={15} className="text-emerald-400" />}
              </div>
              <p
                id="username-hint"
                aria-live="polite"
                className={check.status === "problem" ? "mt-1.5 text-xs text-red-400" : "mt-1.5 text-xs text-foreground-subtle"}
              >
                {check.status === "problem"
                  ? check.message
                  : check.status === "free"
                    ? `@${normalizeUsername(name)} is available.`
                    : "Letters, numbers, underscores and dots. Your page will be at /u/your-username."}
              </p>
            </div>

            <div>
              <label htmlFor="profile-name" className="mb-2 block text-sm font-bold text-foreground">
                Display name
              </label>
              <input
                id="profile-name"
                name="displayName"
                defaultValue={displayName}
                maxLength={80}
                className={inputClass}
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="profile-bio" className="text-sm font-bold text-foreground">
                  Bio
                </label>
                <span className="text-xs text-foreground-subtle">{bioText.length} / 280</span>
              </div>
              <textarea
                id="profile-bio"
                name="bio"
                value={bioText}
                maxLength={280}
                rows={4}
                onChange={(e) => setBioText(e.target.value)}
                placeholder="What you collect, and what you're drawn to"
                className={`${inputClass} resize-none font-normal leading-relaxed`}
              />
            </div>

            {state.error && (
              <p role="alert" className="text-sm text-red-400">
                {state.error}
              </p>
            )}
          </div>

          <DialogFooter>
            <div className="flex w-full items-center justify-end gap-2.5">
              <DialogClose asChild>
                <button
                  type="button"
                  className="flex-1 rounded-xl border border-border px-5 py-3 text-sm font-bold text-foreground transition-colors hover:bg-surface-overlay sm:flex-none"
                >
                  Cancel
                </button>
              </DialogClose>
              <button
                type="submit"
                disabled={saving || blocked}
                className="flex-1 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
