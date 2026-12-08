"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import { Camera, Check, ChevronDown, Globe, Instagram, Linkedin, Pencil, Twitter } from "lucide-react";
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
import { cn, initialsFromName } from "@/lib/utils";
import { cropSquareToBlob, resizeImage, resizeImageToBlob } from "@/lib/resize-image";
import { useProfileStore, type ArtistProfile, type Availability } from "@/store/profile.store";
import { setAvatar, updateArtistDetails, updateProfile } from "@/app/actions/profile";
import { uploadImage } from "@/lib/upload-image";
import { normalizeUsername, usernameProblem, USERNAME_MAX } from "@/lib/username";
import type { Profile } from "@/lib/profiles";

/** The signed-in artist's profile as saved on the server. */
export type AccountProfile = Profile;

/** The saved profile in the shape this form edits. */
export function accountToForm(account: AccountProfile): ArtistProfile {
  return {
    displayName: account.displayName || account.username,
    username: account.username,
    discipline: account.discipline,
    location: account.location,
    bio: account.bio,
    availability: account.availability,
    instagram: account.instagram,
    linkedin: account.linkedin,
    twitter: account.twitter,
    website: account.website,
    avatar: account.avatarUrl ?? undefined,
    cover: account.coverUrl ?? undefined,
  };
}

const disciplines = [
  "Oil & mixed media",
  "Acrylic painting",
  "Photography",
  "Sculpture",
  "Textile & fibre art",
  "Digital art",
];

const availabilityOptions = [
  { key: "open", label: "Open to commissions", dot: "bg-emerald-400" },
  { key: "enquiries", label: "Enquiries only", dot: "bg-gold" },
  { key: "closed", label: "Closed", dot: "bg-foreground-subtle" },
] as const;

const MAX_BIO_LENGTH = 280;

/**
 * Edit an artist's public profile. Signed in, everything is saved on the server
 * (photos upload when you save); in the signed-out demo it stays in this browser.
 */
export function EditProfileModal({ account }: { account: AccountProfile | null }) {
  const [open, setOpen] = useState(false);
  const stored = useProfileStore((st) => st.profile);
  const saved: ArtistProfile = account ? accountToForm(account) : stored;
  // Newly picked photos, uploaded only when the person saves.
  const pendingAvatar = useRef<Blob | null>(null);
  const pendingCover = useRef<Blob | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const saveProfile = useProfileStore((st) => st.saveProfile);
  const [form, setForm] = useState<ArtistProfile>(saved);
  const [imageError, setImageError] = useState<string | null>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const avatarInput = useRef<HTMLInputElement>(null);

  function set<K extends keyof ArtistProfile>(key: K, value: ArtistProfile[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleOpenChange(next: boolean) {
    // Start from the saved profile each time, so Cancel discards edits.
    if (next) {
      setForm(saved);
      setImageError(null);
      setSaveError(null);
      pendingAvatar.current = null;
      pendingCover.current = null;
    }
    setOpen(next);
  }

  async function handleImage(e: ChangeEvent<HTMLInputElement>, key: "avatar" | "cover") {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setImageError("Choose a JPG, PNG or WebP image.");
    if (file.size > 20 * 1024 * 1024) return setImageError("Images must be under 20 MB.");
    try {
      if (account) {
        // Show a local preview; the photo uploads when the person saves.
        const blob = key === "avatar" ? await cropSquareToBlob(file) : await resizeImageToBlob(file, 1800);
        (key === "avatar" ? pendingAvatar : pendingCover).current = blob;
        set(key, URL.createObjectURL(blob));
      } else {
        set(key, await resizeImage(file, key === "avatar" ? 320 : 1400));
      }
      setImageError(null);
    } catch {
      setImageError("That image couldn't be read. Try another file.");
    }
  }

  const username = normalizeUsername(form.username);
  const usernameError = username === normalizeUsername(saved.username) ? null : usernameProblem(username);

  async function saveToServer(next: ArtistProfile, account: AccountProfile): Promise<string | null> {
    // Username, name and statement first: the server refuses a username someone else has.
    const data = new FormData();
    data.set("username", next.username);
    data.set("displayName", next.displayName);
    data.set("bio", next.bio);
    const result = await updateProfile({ error: null }, data);
    if (result.error) return result.error;

    let coverUrl: string | undefined;
    try {
      if (pendingCover.current) coverUrl = await uploadImage(pendingCover.current, "covers", account.userId);
      if (pendingAvatar.current) {
        const url = await uploadImage(pendingAvatar.current, "avatars", account.userId);
        const photo = await setAvatar(url);
        if (photo.error) return photo.error;
        pendingAvatar.current = null;
      }
    } catch {
      return "Your details were saved, but a photo didn't upload. Try again.";
    }

    const details = await updateArtistDetails({
      discipline: next.discipline,
      location: next.location,
      availability: next.availability,
      instagram: next.instagram,
      twitter: next.twitter,
      linkedin: next.linkedin,
      website: next.website,
      coverUrl,
    });
    if (details.error) return details.error;
    pendingCover.current = null;
    return null;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (form.displayName.trim().length < 2 || usernameError) return;
    const next = { ...form, displayName: form.displayName.trim(), username };

    if (account) {
      setSaving(true);
      const error = await saveToServer(next, account);
      setSaving(false);
      if (error) return setSaveError(error);
    } else {
      saveProfile(next);
    }
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised"
        >
          Edit profile
        </button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-2xl">
        <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-col">
          <DialogHeader>
            <DialogTitle>Edit profile</DialogTitle>
            <DialogDescription>This is what collectors see on your public page.</DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-7">
            {/* Cover + avatar. The avatar overlaps the bottom edge of the cover photo, so it must
                sit outside the cover's own overflow-hidden box â€” otherwise its lower half gets clipped. */}
            <div className="relative mb-14">
              <div className="relative flex h-32 items-center justify-center overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-surface-overlay to-surface-raised">
                {form.cover && <Image src={form.cover} alt="" fill unoptimized className="object-cover" />}
                <input
                  ref={coverInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleImage(e, "cover")}
                />
                <button
                  type="button"
                  onClick={() => coverInput.current?.click()}
                  className="relative inline-flex items-center gap-2 rounded-lg border border-border-subtle bg-background/75 px-3.5 py-2 text-xs font-bold text-foreground transition-colors hover:bg-background"
                >
                  <Camera size={14} className="text-gold" />
                  Change cover
                </button>
              </div>
              <div className="absolute -bottom-[38px] left-6">
                <div className="relative flex h-[92px] w-[92px] items-center justify-center rounded-2xl border-4 border-surface bg-gradient-to-br from-accent to-gold font-heading text-3xl font-extrabold text-background">
                  {form.avatar ? (
                    <Image src={form.avatar} alt="" fill unoptimized className="rounded-xl object-cover" />
                  ) : (
                    initialsFromName(form.displayName || "?")
                  )}
                  <input
                    ref={avatarInput}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleImage(e, "avatar")}
                  />
                  <button
                    type="button"
                    aria-label="Change avatar"
                    onClick={() => avatarInput.current?.click()}
                    className="absolute -bottom-2 -right-2 flex h-[30px] w-[30px] items-center justify-center rounded-full border border-border bg-surface-raised text-gold transition-colors hover:bg-surface-overlay"
                  >
                    <Pencil size={13} />
                  </button>
                </div>
              </div>
            </div>

            {imageError && (
              <p role="alert" className="-mt-8 mb-6 text-right text-xs text-red-400">
                {imageError}
              </p>
            )}

            {/* Form grid */}
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Display name">
                <input
                  type="text"
                  value={form.displayName}
                  required
                  minLength={2}
                  maxLength={80}
                  onChange={(e) => set("displayName", e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground outline-none transition focus:border-accent"
                />
              </Field>

              <Field label="Username">
                <div className="flex items-center rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold focus-within:border-accent">
                  <span className="text-foreground-subtle">@</span>
                  <input
                    type="text"
                    value={form.username}
                    maxLength={USERNAME_MAX + 1}
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={usernameError ? true : undefined}
                    onChange={(e) => set("username", e.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-foreground outline-none"
                  />
                </div>
                {usernameError && <p className="mt-1.5 text-xs font-medium normal-case text-red-400">{usernameError}</p>}
              </Field>

              <Field label="Primary discipline">
                <div className="relative">
                  <select
                    value={form.discipline}
                    onChange={(e) => set("discipline", e.target.value)}
                    className="w-full appearance-none rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground outline-none transition focus:border-accent"
                  >
                    {!form.discipline && <option value="">Choose a discipline</option>}
                    {disciplines.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={14}
                    className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-foreground-muted"
                  />
                </div>
              </Field>

              <Field label="Location">
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => set("location", e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground outline-none transition focus:border-accent"
                />
              </Field>

              <div className="sm:col-span-2">
                <div className="mb-2 flex items-center justify-between">
                  <FieldLabel>Artist statement</FieldLabel>
                  <span className="text-xs font-medium text-foreground-subtle">
                    {form.bio.length} / {MAX_BIO_LENGTH}
                  </span>
                </div>
                <textarea
                  value={form.bio}
                  maxLength={MAX_BIO_LENGTH}
                  onChange={(e) => set("bio", e.target.value)}
                  rows={4}
                  className="w-full resize-none rounded-xl border border-border bg-background px-4 py-3.5 text-sm leading-relaxed text-foreground outline-none transition focus:border-accent"
                />
              </div>

              <div className="sm:col-span-2">
                <FieldLabel className="mb-2.5 block">Availability</FieldLabel>
                <div className="flex flex-col gap-2 sm:flex-row">
                  {availabilityOptions.map((opt) => {
                    const isActive = form.availability === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => set("availability", opt.key as Availability)}
                        className={cn(
                          "flex flex-1 items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left text-sm font-semibold transition-colors",
                          isActive
                            ? "border-accent bg-surface-raised text-foreground"
                            : "border-border bg-background text-foreground-muted hover:text-foreground"
                        )}
                      >
                        <span className={cn("h-[9px] w-[9px] flex-shrink-0 rounded-full", opt.dot)} />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-2">
                <FieldLabel className="mb-2.5 block">Social links</FieldLabel>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <SocialField icon={Instagram} value={form.instagram} onChange={(v) => set("instagram", v)} placeholder="Instagram" />
                  <SocialField icon={Linkedin} value={form.linkedin} onChange={(v) => set("linkedin", v)} placeholder="Add LinkedIn" />
                  <SocialField icon={Twitter} value={form.twitter} onChange={(v) => set("twitter", v)} placeholder="Add X / Twitter" />
                  <SocialField icon={Globe} value={form.website} onChange={(v) => set("website", v)} placeholder="Add website" />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            {saveError ? (
              <span role="alert" className="text-xs font-medium text-red-400">
                {saveError}
              </span>
            ) : (
              <span className="hidden text-xs font-medium text-foreground-subtle sm:inline">
                Changes are saved to your public profile.
              </span>
            )}
            <div className="flex w-full items-center gap-2.5 sm:w-auto">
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
                disabled={saving || Boolean(usernameError)}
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

function FieldLabel({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("text-xs font-bold uppercase tracking-wide text-foreground-muted", className)}>
      {children}
    </span>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <FieldLabel className="mb-2 block">{label}</FieldLabel>
      {children}
    </label>
  );
}

function SocialField({
  icon: Icon,
  value,
  onChange,
  placeholder,
}: {
  icon: typeof Instagram;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-border bg-background px-3.5 py-3 focus-within:border-accent">
      <span className="flex h-[22px] w-[22px] flex-shrink-0 items-center justify-center rounded-md bg-surface-overlay text-gold">
        <Icon size={12} />
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-foreground outline-none placeholder:text-foreground-subtle placeholder:font-medium"
      />
      {value && <Check size={14} className="flex-shrink-0 text-emerald-400" />}
    </div>
  );
}
