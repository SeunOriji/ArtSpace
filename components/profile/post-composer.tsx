"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { createPost, type FormState } from "@/app/actions/profile";
import { resizeImageToBlob } from "@/lib/resize-image";
import { IMAGE_TYPES } from "@/lib/uploads";
import { uploadImage } from "@/lib/upload-image";

const MAX_BODY = 1000;

/** Write a post, optionally with one photo. The photo uploads as soon as it's picked. */
export function PostComposer({ userId }: { userId: string }) {
  const [state, formAction, posting] = useActionState<FormState, FormData>(createPost, { error: null });
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState<{ preview: string; url: string | null } | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [seenState, setSeenState] = useState(state);

  // Clear the box after a successful post.
  if (state !== seenState) {
    setSeenState(state);
    if (state.ok) {
      setBody("");
      setPhoto(null);
    }
  }

  // Free the preview's memory when the photo is removed or replaced.
  const preview = photo?.preview;
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function handlePhoto(file: File | undefined) {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setPhotoError("Choose a JPG, PNG or WebP image.");
    if (file.size > 20 * 1024 * 1024) return setPhotoError("Choose an image under 20 MB.");
    setPhotoError(null);
    const preview = URL.createObjectURL(file);
    setPhoto({ preview, url: null });
    try {
      const blob = await resizeImageToBlob(file, 1600);
      const url = await uploadImage(blob, "posts", userId);
      setPhoto((p) => (p?.preview === preview ? { preview, url } : p));
    } catch {
      setPhoto(null);
      setPhotoError("That photo didn't upload. Try again.");
    }
  }

  function removePhoto() {
    setPhoto(null);
  }

  const uploading = photo !== null && photo.url === null;
  const canPost = (body.trim().length > 0 || photo?.url) && !uploading && !posting;

  return (
    <form action={formAction} className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <label htmlFor="post-body" className="sr-only">
        Write a post
      </label>
      <textarea
        id="post-body"
        name="body"
        value={body}
        maxLength={MAX_BODY}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
        placeholder="Share a work you've collected, a studio visit, or what you're looking for"
        className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-foreground outline-none placeholder:text-foreground-subtle"
      />
      <input type="hidden" name="imageUrl" value={photo?.url ?? ""} />
      <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-foreground-muted">
        <input type="checkbox" name="mature" className="h-4 w-4 accent-accent" />
        Mature Content (only people 18 or older who opted in will see it)
      </label>

      {photo && (
        <div className="relative mt-2 inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the picked file */}
          <img src={photo.preview} alt="Photo to post" className="max-h-64 rounded-xl border border-border-subtle" />
          {uploading && (
            <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-background/60 text-xs font-semibold text-foreground">
              <Loader2 size={16} className="mr-2 animate-spin" /> Uploading
            </span>
          )}
          <button
            type="button"
            aria-label="Remove photo"
            onClick={removePhoto}
            className="absolute right-2 top-2 rounded-full bg-background/80 p-1.5 text-foreground transition-colors hover:bg-background"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {(photoError || state.error) && (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {photoError || state.error}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-border-subtle pt-3">
        <input
          ref={fileInput}
          type="file"
          accept={IMAGE_TYPES.join(",")}
          className="hidden"
          onChange={(e) => {
            void handlePhoto(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={photo !== null}
          className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-foreground-muted transition-colors hover:bg-surface-raised hover:text-foreground disabled:opacity-50"
        >
          <ImagePlus size={17} className="text-gold" />
          Add photo
        </button>
        <div className="flex items-center gap-3">
          {body.length > MAX_BODY - 100 && (
            <span className="text-xs text-foreground-subtle">{MAX_BODY - body.length} left</span>
          )}
          <button
            type="submit"
            disabled={!canPost}
            className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {posting ? "Posting…" : "Post"}
          </button>
        </div>
      </div>
    </form>
  );
}
