"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronLeft, CircleCheck, ImagePlus, Loader2, Plus, Video, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { resizeImageToBlob } from "@/lib/resize-image";
import { uploadImage, uploadVideo } from "@/lib/upload-image";
import { IMAGE_TYPES, VIDEO_MAX_BYTES, VIDEO_TYPES } from "@/lib/uploads";
import { saveArtwork, type ArtworkInput } from "@/app/actions/artworks";
import type { ArtworkRecord, Medium } from "@/lib/artworks-db";

const MAX_SHOTS = 8;
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
const STAGE_NAMES = ["Sketch", "Underpaint", "Layering", "Detail", "Finish"];

const MEDIUM_OPTIONS: { value: Medium; label: string }[] = [
  { value: "painting", label: "Painting" },
  { value: "sculpture", label: "Sculpture" },
  { value: "photography", label: "Photography" },
  { value: "textile", label: "Textile" },
  { value: "ceramic", label: "Ceramic" },
  { value: "print", label: "Print" },
  { value: "digital", label: "Digital" },
  { value: "mixed", label: "Mixed media" },
];

/** A photo that's either uploaded already (url) or waiting to upload when the artist saves (file). */
interface Photo {
  id: string;
  label: string;
  preview: string;
  url?: string;
  file?: Blob;
}

interface VideoFile {
  name: string;
  size: number;
  url?: string;
  file?: File;
}

const inputClass =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground outline-none transition focus:border-accent placeholder:font-medium placeholder:text-foreground-subtle";

/** Add a new work, or edit one (initial). Photos and the video upload when the artist saves. */
export function UploadWorkForm({ userId, initial }: { userId: string; initial?: ArtworkRecord }) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);

  const [title, setTitle] = useState(initial?.title ?? "");
  const [medium, setMedium] = useState<Medium | "">(initial?.medium ?? "");
  const [materials, setMaterials] = useState(initial?.materials ?? "");
  const [dimensions, setDimensions] = useState(initial?.dimensions ?? "");
  const [year, setYear] = useState(initial?.year ? String(initial.year) : String(new Date().getFullYear()));
  const [isEdition, setIsEdition] = useState(Boolean(initial?.editionSize));
  const [editionSize, setEditionSize] = useState(initial?.editionSize ? String(initial.editionSize) : "10");
  const [forSale, setForSale] = useState(initial?.forSale ?? true);
  const [mature, setMature] = useState(initial?.mature ?? false);
  const [price, setPrice] = useState(initial?.price ? String(initial.price) : "");
  const [note, setNote] = useState(initial?.description ?? "");
  // A timed drop: the edition is listed now but can only be bought from this time (the artist's local time).
  const [timed, setTimed] = useState(() => Boolean(initial?.releaseAt && new Date(initial.releaseAt).getTime() > Date.now()));
  const [releaseLocal, setReleaseLocal] = useState(initial?.releaseAt ? toLocalInput(initial.releaseAt) : "");

  const [photo, setPhoto] = useState<Photo | null>(
    initial ? { id: "main", label: "", preview: initial.imageUrl, url: initial.imageUrl } : null
  );
  const [shots, setShots] = useState<Photo[]>(
    initial?.processShots.map((s, i) => ({ id: `s${i}`, label: s.label, preview: s.url, url: s.url })) ?? []
  );
  const [video, setVideo] = useState<VideoFile | null>(
    initial?.craftVideoUrl ? { name: "Proof-of-Craft video", size: 0, url: initial.craftVideoUrl } : null
  );

  const [photoError, setPhotoError] = useState<string | null>(null);
  const [shotError, setShotError] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);

  const photoInput = useRef<HTMLInputElement>(null);
  const shotInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  // Free local previews when the form goes away.
  const previews = useRef<string[]>([]);
  useEffect(() => {
    const list = previews.current;
    return () => list.forEach((u) => URL.revokeObjectURL(u));
  }, []);
  function preview(blob: Blob) {
    const url = URL.createObjectURL(blob);
    previews.current.push(url);
    return url;
  }

  async function handlePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setPhotoError("Choose a JPG, PNG or WebP image.");
    if (file.size > MAX_SOURCE_BYTES) return setPhotoError("Choose an image under 25 MB.");
    try {
      const blob = await resizeImageToBlob(file, 2400, 0.9);
      setPhoto({ id: "main", label: "", preview: preview(blob), file: blob });
      setPhotoError(null);
    } catch {
      setPhotoError("That image couldn't be read. Try another file.");
    }
  }

  async function handleShots(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    const images = files.filter((f) => IMAGE_TYPES.includes(f.type) && f.size <= MAX_SOURCE_BYTES);
    const room = MAX_SHOTS - shots.length;
    if (images.length < files.length) setShotError("Some files were skipped: shots must be JPG, PNG or WebP under 25 MB.");
    else if (images.length > room) setShotError(`You can add up to ${MAX_SHOTS} shots.`);
    else setShotError(null);
    const added: Photo[] = [];
    for (const [i, file] of images.slice(0, room).entries()) {
      const index = shots.length + i;
      const blob = await resizeImageToBlob(file, 1600).catch(() => null);
      if (!blob) continue;
      added.push({
        id: `${Date.now()}-${index}`,
        label: STAGE_NAMES[index] ?? `Shot ${index + 1}`,
        preview: preview(blob),
        file: blob,
      });
    }
    setShots((list) => [...list, ...added]);
  }

  function handleVideo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!VIDEO_TYPES.includes(file.type)) return setVideoError("Choose an MP4 or MOV video.");
    if (file.size > VIDEO_MAX_BYTES) return setVideoError("That video is over the 200 MB limit.");
    setVideoError(null);
    setVideo({ name: file.name, size: file.size, file });
  }

  const releasing = isEdition && forSale && timed;
  const yearNumber = Number(year);
  const thisYear = new Date().getFullYear();
  const detailsProblem = !photo
    ? "Add a photo of the work."
    : !title.trim()
      ? "Give the work a title."
      : !medium
        ? "Choose a medium."
        : year && (!Number.isInteger(yearNumber) || yearNumber < 1900 || yearNumber > thisYear)
          ? `Enter a year between 1900 and ${thisYear}.`
          : isEdition && !(Number(editionSize) >= 2 && Number(editionSize) <= 1000)
            ? "An edition is between 2 and 1,000 copies."
            : releasing && !releaseLocal
              ? "Pick when the drop goes on sale, or turn off the timed drop."
              : null;
  // Checked when saving, since "the future" moves on while the form is open.
  const releaseInPast = () => releasing && !(new Date(releaseLocal).getTime() > Date.now());

  // A Proof-of-Craft video is how buyers know a work is genuinely the artist's own,
  // so it's required once the work can be bought.
  const priceIsValid = !forSale || Number(price) > 0;
  const publishProblem =
    detailsProblem ??
    (!priceIsValid
      ? "Enter a price above ₦0 to list this work for sale."
      : forSale && !video
        ? "Add a Proof-of-Craft video to list this work for sale."
        : null);
  const saving = progress !== null;

  function handleContinue() {
    if (detailsProblem) return setSaveError(detailsProblem);
    if (releaseInPast()) return setSaveError("Pick a release time in the future, or turn off the timed drop.");
    setSaveError(null);
    setStep(2);
  }

  async function handleSave(publish: boolean) {
    if (saving || !photo) return;
    const problem =
      (publish ? publishProblem : detailsProblem) ??
      (releaseInPast() ? "Pick a release time in the future, or turn off the timed drop." : null);
    if (problem) {
      setSaveError(problem);
      if (detailsProblem) setStep(1);
      return;
    }
    setSaveError(null);
    try {
      setProgress("Uploading photo…");
      const imageUrl = photo.url ?? (await uploadImage(photo.file!, "works", userId));
      setPhoto({ ...photo, url: imageUrl, file: undefined });

      const processShots: { url: string; label: string }[] = [];
      for (const [i, shot] of shots.entries()) {
        setProgress(`Uploading process shots (${i + 1} of ${shots.length})…`);
        processShots.push({ url: shot.url ?? (await uploadImage(shot.file!, "works", userId)), label: shot.label });
      }
      setShots((list) => list.map((s, i) => ({ ...s, url: processShots[i]?.url ?? s.url, file: undefined })));

      let craftVideoUrl = video?.url ?? null;
      if (video?.file) {
        setProgress("Uploading video… 0%");
        const url = await uploadVideo(video.file, userId, (p) => setProgress(`Uploading video… ${p}%`));
        craftVideoUrl = url;
        setVideo({ ...video, url, file: undefined });
      }

      setProgress(publish ? "Publishing…" : "Saving draft…");
      const input: ArtworkInput = {
        title,
        description: note,
        medium: medium as Medium,
        materials,
        year: year ? yearNumber : null,
        dimensions,
        editionSize: isEdition ? Number(editionSize) : null,
        forSale,
        mature,
        price: forSale && price ? Number(price) : null,
        imageUrl,
        processShots,
        craftVideoUrl,
        releaseAt: releasing && releaseLocal ? new Date(releaseLocal).toISOString() : null,
      };
      const result = await saveArtwork(input, publish, initial?.id);
      if ("error" in result) {
        setProgress(null);
        return setSaveError(result.error);
      }
      router.push("/dashboard/portfolio");
      router.refresh();
    } catch {
      setProgress(null);
      setSaveError("Something didn't upload. Check your connection and try again.");
    }
  }

  const mediumLabel = MEDIUM_OPTIONS.find((m) => m.value === medium)?.label;
  const summary = [mediumLabel, materials, dimensions].filter(Boolean).join(", ");

  return (
    <div>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
        <div className="flex items-center gap-3">
          {step === 2 ? (
            <button type="button" onClick={() => setStep(1)} aria-label="Back to the work's details" className={backClass}>
              <ChevronLeft size={16} />
            </button>
          ) : (
            <Link href="/dashboard/portfolio" aria-label="Back to portfolio" className={backClass}>
              <ChevronLeft size={16} />
            </Link>
          )}
          <div>
            <h1 className="font-heading text-xl font-extrabold text-foreground">
              {initial ? "Edit artwork" : "Add artwork"}
            </h1>
            <p className="mt-0.5 text-xs font-medium text-foreground-subtle">
              Step {step} of 2: {step === 1 ? "The work" : "Price and creative process"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={saving}
            className="px-4 py-2.5 text-sm font-bold text-foreground-muted transition-colors hover:text-foreground disabled:opacity-50"
          >
            Save draft
          </button>
          {step === 1 ? (
            <button
              type="button"
              onClick={handleContinue}
              className="rounded-xl border border-accent bg-accent px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSave(true)}
              disabled={saving}
              className={cn(
                "rounded-xl border px-5 py-2.5 text-sm font-bold transition-colors disabled:opacity-60",
                publishProblem
                  ? "border-border-subtle bg-transparent text-foreground-subtle"
                  : "border-accent bg-accent text-white hover:bg-accent-hover"
              )}
            >
              {initial?.status === "published" ? "Save changes" : "Publish work"}
            </button>
          )}
        </div>
      </header>

      {(saveError || progress) && (
        <p
          role={saveError ? "alert" : "status"}
          className={cn(
            "mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold",
            saveError ? "border-red-500/30 bg-red-500/10 text-red-300" : "border-border bg-surface text-foreground"
          )}
        >
          {progress && !saveError && <Loader2 size={15} className="animate-spin text-gold" />}
          {saveError ?? progress}
        </p>
      )}

      <div className="mt-7 grid gap-7 lg:grid-cols-[340px_1fr]">
        {/* LEFT: the work */}
        <div className="flex flex-col gap-4">
          <input ref={photoInput} type="file" accept={IMAGE_TYPES.join(",")} className="hidden" onChange={handlePhoto} />
          <button
            type="button"
            onClick={() => photoInput.current?.click()}
            disabled={saving}
            aria-label={photo ? "Change the work's photo" : "Add a photo of the work"}
            className={cn(
              "group relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-surface-overlay to-surface-raised transition-colors",
              photo ? "border border-border" : "border-[1.5px] border-dashed border-accent/70 hover:border-accent"
            )}
          >
            {photo ? (
              <>
                <Image src={photo.preview} alt="" fill unoptimized className="object-cover" />
                <span className="absolute bottom-3 left-3 rounded-lg bg-background/80 px-3 py-1.5 text-xs font-bold text-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  Change photo
                </span>
              </>
            ) : (
              <span className="flex flex-col items-center gap-2.5 px-6 text-center">
                <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-accent">
                  <ImagePlus size={20} className="text-background" />
                </span>
                <span className="text-sm font-bold text-foreground">Add a photo of the finished work</span>
                <span className="text-xs font-medium text-foreground-subtle">
                  JPG, PNG or WebP, in good light, straight on
                </span>
              </span>
            )}
          </button>
          {photoError && (
            <p role="alert" className="-mt-2 text-xs text-red-400">
              {photoError}
            </p>
          )}

          {step === 2 && (
            <>
              <div>
                <p className="font-heading text-lg font-extrabold text-foreground">{title}</p>
                {summary && <p className="mt-0.5 text-sm font-medium text-foreground-subtle">{summary}</p>}
              </div>
              <SalePanel forSale={forSale} setForSale={setForSale} price={price} setPrice={setPrice} />
              <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface p-4 text-sm">
                <input type="checkbox" checked={mature} onChange={(e) => setMature(e.target.checked)} className="mt-0.5 h-4 w-4 accent-accent" />
                <span>
                  <span className="block font-semibold text-foreground">Mature Content</span>
                  <span className="block text-foreground-muted">Artistic nudity or graphic themes. Only people who confirmed they are 18 or older will see this work.</span>
                </span>
              </label>
            </>
          )}
        </div>

        {/* RIGHT */}
        {step === 1 ? (
          <div className="grid content-start gap-5 rounded-2xl border border-border bg-surface p-5 sm:grid-cols-2 sm:p-6">
            <Field label="Title" htmlFor="work-title" className="sm:col-span-2">
              <input
                id="work-title"
                value={title}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Harmattan Dusk"
                className={inputClass}
              />
            </Field>
            <Field label="Medium" htmlFor="work-medium">
              <div className="relative">
                <select
                  id="work-medium"
                  value={medium}
                  onChange={(e) => setMedium(e.target.value as Medium)}
                  className={cn(inputClass, "appearance-none")}
                >
                  <option value="" disabled>
                    Choose a medium
                  </option>
                  {MEDIUM_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-foreground-muted"
                />
              </div>
            </Field>
            <Field label="Materials" htmlFor="work-materials">
              <input
                id="work-materials"
                value={materials}
                maxLength={80}
                onChange={(e) => setMaterials(e.target.value)}
                placeholder="Oil on canvas"
                className={inputClass}
              />
            </Field>
            <Field label="Size" htmlFor="work-size">
              <input
                id="work-size"
                value={dimensions}
                maxLength={60}
                onChange={(e) => setDimensions(e.target.value)}
                placeholder="90 × 120 cm"
                className={inputClass}
              />
            </Field>
            <Field label="Year made" htmlFor="work-year">
              <input
                id="work-year"
                inputMode="numeric"
                value={year}
                maxLength={4}
                onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))}
                className={inputClass}
              />
            </Field>
            <div className="sm:col-span-2">
              <p className="mb-2 text-sm font-bold text-foreground">Original or edition</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Choice active={!isEdition} onClick={() => setIsEdition(false)} title="Original" body="One of one" />
                <Choice active={isEdition} onClick={() => setIsEdition(true)} title="Edition" body="Numbered copies, like prints" />
              </div>
              {isEdition && (
                <label className="mt-3 flex items-center gap-3 text-sm font-medium text-foreground-muted">
                  Number of copies
                  <input
                    inputMode="numeric"
                    value={editionSize}
                    maxLength={4}
                    onChange={(e) => setEditionSize(e.target.value.replace(/\D/g, ""))}
                    className="w-24 rounded-xl border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground outline-none focus:border-accent"
                  />
                </label>
              )}
              {isEdition && forSale && (
                <div className="mt-4 rounded-xl border border-border bg-surface p-4">
                  <label className="flex cursor-pointer items-start gap-3 text-sm text-foreground">
                    <input
                      type="checkbox"
                      checked={timed}
                      onChange={(e) => setTimed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-accent"
                    />
                    <span>
                      <span className="font-bold">Release it as a timed drop</span>
                      <span className="mt-0.5 block text-foreground-muted">
                        Collectors see it under Coming soon on Drops and can ask for an email. It can only be bought from the
                        time you set.
                      </span>
                    </span>
                  </label>
                  {timed && (
                    <label className="mt-3 flex flex-wrap items-center gap-3 text-sm font-medium text-foreground-muted">
                      Goes on sale
                      <input
                        type="datetime-local"
                        value={releaseLocal}
                        min={toLocalInput(new Date().toISOString())}
                        onChange={(e) => setReleaseLocal(e.target.value)}
                        className="rounded-xl border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground outline-none focus:border-accent [color-scheme:dark]"
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-[18px]">
            <div
              className={cn(
                "flex items-start gap-3.5 rounded-2xl border p-5",
                forSale ? "border-accent bg-surface-raised" : "border-border bg-surface"
              )}
            >
              <span className="flex h-[38px] w-[38px] flex-shrink-0 items-center justify-center rounded-[10px] bg-surface-overlay">
                <CircleCheck size={20} className={forSale ? "text-accent" : "text-gold"} />
              </span>
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <h2 className="font-heading text-base font-bold text-foreground">Creative process</h2>
                  <Badge required={forSale} />
                </div>
                <p className="text-sm leading-relaxed text-foreground-muted">
                  {forSale
                    ? "Because this work is listed for sale, a Proof-of-Craft video is required. It shows buyers the work is genuinely yours."
                    : "This work isn't for sale, so sharing your process is optional, but it helps collectors connect with how the piece was made."}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-5">
              <div className="mb-3.5 flex items-center justify-between">
                <div>
                  <p className="font-heading text-sm font-bold text-foreground">Proof-of-Craft video</p>
                  <p className="mt-0.5 text-xs font-medium text-foreground-subtle">
                    A short clip of you making this work, with your hands visible.
                  </p>
                </div>
                <Badge required={forSale} />
              </div>
              <input ref={videoInput} type="file" accept={VIDEO_TYPES.join(",")} onChange={handleVideo} className="hidden" />
              {video ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-background px-4 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
                      <Video size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{video.name}</p>
                      <p className="text-xs text-foreground-subtle">
                        {video.url ? "Uploaded" : `${(video.size / (1024 * 1024)).toFixed(1)} MB, uploads when you save`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVideo(null)}
                    disabled={saving}
                    aria-label="Remove video"
                    className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-border text-foreground-muted transition-colors hover:text-foreground"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => videoInput.current?.click()}
                  className={cn(
                    "flex aspect-[16/7] w-full flex-col items-center justify-center gap-2.5 rounded-xl border-[1.5px] border-dashed transition-colors",
                    forSale
                      ? "border-accent/70 bg-background hover:border-accent"
                      : "border-border-subtle bg-background hover:border-foreground-subtle"
                  )}
                >
                  <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-accent">
                    <Video size={20} className="text-background" />
                  </span>
                  <span className="text-center">
                    <span className="block text-sm font-bold text-foreground">Record or upload a video</span>
                    <span className="mt-0.5 block text-xs font-medium text-foreground-subtle">
                      MP4 or MOV, up to 90 seconds and 200 MB
                    </span>
                  </span>
                </button>
              )}
              {videoError && (
                <p role="alert" className="mt-3 text-xs text-red-400">
                  {videoError}
                </p>
              )}
              <p className="mt-3 text-xs leading-relaxed text-foreground-subtle">
                The video plays on the work&apos;s page, so collectors can watch how it was made.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="font-heading text-sm font-bold text-foreground">Process timeline</p>
                  <p className="mt-0.5 text-xs font-medium text-foreground-subtle">
                    Add progress shots from sketch to finish, in order.
                  </p>
                </div>
                <Badge required={false} />
              </div>
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                {shots.map((shot) => (
                  <div
                    key={shot.id}
                    className="relative aspect-square overflow-hidden rounded-[10px] border border-border bg-gradient-to-br from-surface-overlay to-surface-raised"
                  >
                    <Image src={shot.preview} alt={shot.label} fill unoptimized className="object-cover" />
                    <span className="absolute bottom-1.5 left-1.5 rounded-full bg-background px-1.5 py-0.5 text-[9px] font-bold text-gold">
                      {shot.label}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${shot.label} shot`}
                      disabled={saving}
                      onClick={() => setShots((list) => list.filter((s) => s.id !== shot.id))}
                      className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-background/85 text-foreground-muted transition-colors hover:text-red-400"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
                {shots.length < MAX_SHOTS && (
                  <button
                    type="button"
                    onClick={() => shotInput.current?.click()}
                    className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-[10px] border-[1.5px] border-dashed border-border-subtle text-foreground-muted transition-colors hover:border-accent/50 hover:text-accent"
                  >
                    <Plus size={20} />
                    <span className="text-[10px] font-bold">
                      {shots.length === 0 ? "Add shots" : `Add ${STAGE_NAMES[shots.length]?.toLowerCase() ?? "shot"}`}
                    </span>
                  </button>
                )}
                <input
                  ref={shotInput}
                  type="file"
                  accept={IMAGE_TYPES.join(",")}
                  multiple
                  className="hidden"
                  onChange={handleShots}
                />
              </div>
              {shotError && <p className="mt-2.5 text-xs text-red-400">{shotError}</p>}
            </div>

            <div className="rounded-2xl border border-border bg-surface p-5">
              <label htmlFor="work-story" className="font-heading text-sm font-bold text-foreground">
                The story behind it <span className="text-xs font-semibold text-foreground-subtle">(optional)</span>
              </label>
              <textarea
                id="work-story"
                value={note}
                maxLength={2000}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="Painted over three weeks during the dry-season winds…"
                className="mt-2.5 w-full resize-none rounded-xl border border-border-subtle bg-background px-4 py-3.5 text-sm leading-relaxed text-foreground outline-none transition placeholder:text-foreground-subtle focus:border-accent"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const backClass =
  "flex h-[34px] w-[34px] flex-shrink-0 items-center justify-center rounded-lg border border-border bg-surface-raised text-foreground-muted transition-colors hover:text-foreground";

function Field({
  label,
  htmlFor,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-2 block text-sm font-bold text-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

function Choice({ active, onClick, title, body }: { active: boolean; onClick: () => void; title: string; body: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex-1 rounded-xl border px-4 py-3 text-left transition-colors",
        active ? "border-accent bg-surface-raised" : "border-border bg-background hover:border-foreground-subtle"
      )}
    >
      <span className="block text-sm font-bold text-foreground">{title}</span>
      <span className="block text-xs font-medium text-foreground-subtle">{body}</span>
    </button>
  );
}

function Badge({ required }: { required: boolean }) {
  return (
    <span
      className={cn(
        "flex-shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold",
        required ? "border-gold bg-gold text-background" : "border-border-subtle bg-surface-overlay text-foreground-muted"
      )}
    >
      {required ? "Required" : "Optional"}
    </span>
  );
}

function SalePanel({
  forSale,
  setForSale,
  price,
  setPrice,
}: {
  forSale: boolean;
  setForSale: (v: boolean) => void;
  price: string;
  setPrice: (v: string) => void;
}) {
  return (
    <div className={cn("rounded-2xl border bg-surface p-4 transition-colors", forSale ? "border-accent" : "border-border")}>
      <div className="flex items-center justify-between">
        <div>
          <p className="font-heading text-sm font-bold text-foreground">List for sale</p>
          <p className="mt-0.5 text-xs font-medium text-foreground-subtle">
            {forSale ? "Collectors can buy this work" : "Shown in your portfolio, not for sale"}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={forSale}
          aria-label="List for sale"
          onClick={() => setForSale(!forSale)}
          className={cn(
            "relative h-[26px] w-[46px] flex-shrink-0 rounded-full transition-colors",
            forSale ? "bg-accent" : "bg-surface-overlay"
          )}
        >
          <span
            className={cn(
              "absolute top-[3px] h-5 w-5 rounded-full bg-foreground transition-all",
              forSale ? "left-[23px]" : "left-[3px]"
            )}
          />
        </button>
      </div>
      {forSale && (
        <div className="mt-3.5 flex items-center justify-between border-t border-border-subtle pt-3.5">
          <label htmlFor="work-price" className="text-sm font-medium text-foreground-muted">
            Price
          </label>
          <div className="flex items-center gap-1">
            <span className="font-heading text-sm font-bold text-accent">₦</span>
            <input
              id="work-price"
              inputMode="numeric"
              value={price}
              placeholder="0"
              maxLength={10}
              onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
              className="w-28 bg-transparent text-right font-heading text-sm font-bold text-accent outline-none"
            />
          </div>
        </div>
      )}
    </div>
  );
}

/** An ISO time as the value of a datetime-local input, in the browser's time zone. */
function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
