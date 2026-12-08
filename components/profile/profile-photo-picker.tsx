"use client";

import { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { setAvatar } from "@/app/actions/profile";
import { cropSquareToBlob } from "@/lib/resize-image";
import { uploadImage } from "@/lib/upload-image";
import { IMAGE_TYPES } from "@/lib/uploads";
import { ProfilePhoto } from "./profile-header";

/** The owner's profile photo with a button to upload a new one or remove it. Saves straight away. */
export function ProfilePhotoPicker({ userId, name, url }: { userId: string; name: string; url: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"uploading" | "removing" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setError("Choose a JPG, PNG or WebP image.");
    if (file.size > 20 * 1024 * 1024) return setError("Choose an image under 20 MB.");
    setError(null);
    setBusy("uploading");
    try {
      const uploaded = await uploadImage(await cropSquareToBlob(file), "avatars", userId);
      const result = await setAvatar(uploaded);
      if (result.error) setError(result.error);
    } catch {
      setError("That photo didn't upload. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function handleRemove() {
    setBusy("removing");
    const result = await setAvatar(null);
    setBusy(null);
    if (result.error) setError(result.error);
  }

  const pickFile = () => input.current?.click();

  return (
    <div className="relative">
      <ProfilePhoto name={name} url={url} />
      {busy && (
        <span className="absolute inset-1 flex items-center justify-center rounded-xl bg-background/70">
          <Loader2 size={20} className="animate-spin text-foreground" aria-label={busy === "uploading" ? "Uploading photo" : "Removing photo"} />
        </span>
      )}
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {url ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Change profile photo" disabled={busy !== null} className={cameraClass}>
              <Camera size={14} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={pickFile}>
              <ImagePlus size={15} />
              Upload new photo
            </DropdownMenuItem>
            <DropdownMenuItem destructive onSelect={() => void handleRemove()}>
              <Trash2 size={15} />
              Remove photo
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <button type="button" aria-label="Add profile photo" disabled={busy !== null} onClick={pickFile} className={cameraClass}>
          <Camera size={14} />
        </button>
      )}

      {error && (
        <p role="alert" className="absolute left-0 top-full mt-2 w-64 text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

const cameraClass =
  "absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface-raised text-gold transition-colors hover:bg-surface-overlay disabled:opacity-60";
