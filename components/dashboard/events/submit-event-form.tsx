"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ImagePlus, Loader2, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { createEvent } from "@/app/actions/events";
import { resizeImageToBlob } from "@/lib/resize-image";
import { uploadImage } from "@/lib/upload-image";

type EventType = "exhibition" | "fair" | "workshop" | "talk";
type LocationMode = "in-person" | "virtual";

interface TicketTier {
  id: string;
  name: string;
  price: string;
  available: string;
}

const eventTypes: { key: EventType; label: string }[] = [
  { key: "exhibition", label: "Exhibition" },
  { key: "fair", label: "Fair & market" },
  { key: "workshop", label: "Workshop" },
  { key: "talk", label: "Talk" },
];

const ALLOWED_BANNER_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BANNER_BYTES = 10 * 1024 * 1024;

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

let tierSeq = 0;
function nextTierId(): string {
  tierSeq += 1;
  return `tier-${tierSeq}`;
}

export function SubmitEventForm({ userId }: { userId: string }) {
  const router = useRouter();
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();

  const [eventType, setEventType] = useState<EventType>("exhibition");
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [locationMode, setLocationMode] = useState<LocationMode>("in-person");
  const [venue, setVenue] = useState("");
  const [city, setCity] = useState("");
  const [streamLink, setStreamLink] = useState("");
  const [description, setDescription] = useState("");
  const [ticketed, setTicketed] = useState(false);
  const [tiers, setTiers] = useState<TicketTier[]>(() => [
    { id: nextTierId(), name: "General admission", price: "", available: "" },
  ]);

  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [bannerUploading, setBannerUploading] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [saving, setSaving] = useState<"draft" | "publish" | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (bannerPreview) URL.revokeObjectURL(bannerPreview);
    };
  }, [bannerPreview]);

  function handleBannerChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    if (!ALLOWED_BANNER_TYPES.includes(file.type)) {
      setBannerError("Please choose a JPG, PNG or WebP image.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_BANNER_BYTES) {
      setBannerError("That image is over the 10MB limit.");
      e.target.value = "";
      return;
    }
    setBannerError(null);
    // The effect above revokes the previous preview URL when this one replaces it.
    setBannerPreview(URL.createObjectURL(file));
    setBannerUrl(null);
    setBannerUploading(true);
    e.target.value = "";
    resizeImageToBlob(file, 1600)
      .then((blob) => uploadImage(blob, "events", userId))
      .then(setBannerUrl, () => setBannerError("Couldn't upload the banner. Try again."))
      .finally(() => setBannerUploading(false));
  }

  function addTier() {
    setTiers((t) => [...t, { id: nextTierId(), name: "", price: "", available: "" }]);
  }

  function removeTier(id: string) {
    setTiers((t) => t.filter((tier) => tier.id !== id));
  }

  function updateTier(id: string, field: keyof Omit<TicketTier, "id">, value: string) {
    setTiers((t) => t.map((tier) => (tier.id === id ? { ...tier, [field]: value } : tier)));
  }

  const totalCapacity = tiers.reduce((sum, t) => sum + (parseInt(t.available, 10) || 0), 0);
  const problem = findProblem();
  const canSubmit = problem === null;

  function findProblem(): string | null {
    if (!title.trim()) return "Add an event title.";
    if (!startDate) return "Choose a start date.";
    if (endDate && endDate < startDate) return "The end date can't be before the start date.";
    if (startDate < new Date().toISOString().slice(0, 10) && (endDate || startDate) < new Date().toISOString().slice(0, 10)) {
      return "Choose a date that hasn't passed.";
    }
    if (locationMode === "in-person" && !venue.trim()) return "Add a venue.";
    if (locationMode === "virtual" && !isHttpUrl(streamLink.trim())) return "Add a valid streaming link (https://…).";
    if (ticketed) {
      for (const tier of tiers) {
        if (!tier.name.trim()) return "Give every ticket tier a name.";
        const price = Number(tier.price);
        if (tier.price === "" || !Number.isFinite(price) || price < 0) return `Set a valid price for “${tier.name}”.`;
        const available = Number(tier.available);
        if (!Number.isInteger(available) || available < 1) return `Set how many “${tier.name}” tickets are available.`;
      }
    }
    return null;
  }

  async function save(asDraft: boolean) {
    if (bannerUploading) return;
    setSaving(asDraft ? "draft" : "publish");
    setSaveError(null);
    try {
      const r = await createEvent(
        {
          type: eventType,
          title,
          description,
          startDate,
          endDate: endDate || startDate,
          startTime,
          online: locationMode === "virtual",
          venue,
          city,
          streamLink,
          tiers: ticketed
            ? tiers.map((t) => ({ name: t.name.trim(), price: Math.round(Number(t.price)), available: Number(t.available) }))
            : [],
          bannerUrl,
        },
        asDraft
      );
      if (!r.ok) {
        setSaveError(r.error);
        return;
      }
      router.push("/dashboard/events");
      router.refresh();
    } catch {
      setSaveError("Couldn't save the event. Check your connection.");
    } finally {
      setSaving(null);
    }
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center gap-3 border-b border-border pb-5">
        <Link
          href="/dashboard/events"
          aria-label="Back to events"
          className="flex h-[34px] w-[34px] flex-shrink-0 items-center justify-center rounded-lg border border-border bg-surface-raised text-foreground-muted transition-colors hover:text-foreground"
        >
          <ChevronLeft size={16} />
        </Link>
        <div>
          <h1 className="font-heading text-xl font-extrabold text-foreground sm:text-2xl">Host an event</h1>
          <p className="mt-0.5 text-xs font-medium text-foreground-subtle sm:text-sm">
            Listed as soon as you publish. Collectors can RSVP or reserve places.
          </p>
        </div>
      </div>

      <div className="mx-auto flex max-w-2xl flex-col gap-6 pb-8">
        {/* Banner upload */}
        <div>
          <input
            ref={bannerInputRef}
            type="file"
            accept="image/jpeg,image/png"
            onChange={handleBannerChange}
            className="hidden"
          />
          {bannerPreview ? (
            <div className="relative aspect-[16/6] overflow-hidden rounded-2xl border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={bannerPreview} alt="Event banner preview" className="h-full w-full object-cover" />
              {bannerUploading && (
                <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-lg bg-background/85 px-3 py-1.5 text-xs font-semibold text-foreground">
                  <Loader2 size={13} className="animate-spin" />
                  Uploading…
                </span>
              )}
              <button
                type="button"
                onClick={() => bannerInputRef.current?.click()}
                className="absolute bottom-3 right-3 rounded-lg border border-border-subtle bg-background/85 px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-background"
              >
                Change banner
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => bannerInputRef.current?.click()}
              className="flex aspect-[16/6] w-full flex-col items-center justify-center gap-2.5 rounded-2xl border-[1.5px] border-dashed border-border-subtle bg-surface transition-colors hover:border-accent/50"
            >
              <span className="flex h-[46px] w-[46px] items-center justify-center rounded-full bg-surface-overlay">
                <ImagePlus size={20} className="text-gold" />
              </span>
              <div className="text-center">
                <p className="text-sm font-bold text-foreground">Upload event banner</p>
                <p className="mt-0.5 text-xs font-medium text-foreground-subtle">
                  1600×600px recommended · JPG, PNG or WebP · optional
                </p>
              </div>
            </button>
          )}
          {bannerError && (
            <p role="alert" className="mt-2 text-xs text-red-400">
              {bannerError}
            </p>
          )}
        </div>

        {/* Event type */}
        <Field label="Event type">
          <div className="flex flex-wrap gap-2">
            {eventTypes.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setEventType(t.key)}
                className={cn(
                  "rounded-full px-4 py-2.5 text-sm font-bold transition-colors",
                  eventType === t.key
                    ? "border-[1.5px] border-accent bg-surface-raised text-foreground"
                    : "border border-border bg-background text-foreground-muted hover:text-foreground"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </Field>

        {/* Title */}
        <Field label="Event title" htmlFor={titleId}>
          <input
            id={titleId}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. New Voices: Group Show"
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground outline-none transition focus:border-accent placeholder:text-foreground-subtle placeholder:font-medium"
          />
        </Field>

        {/* Dates */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Start date">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground outline-none transition focus:border-accent [color-scheme:dark]"
            />
          </Field>
          <Field label="End date (optional)">
            <input
              type="date"
              value={endDate}
              min={startDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground outline-none transition focus:border-accent [color-scheme:dark]"
            />
          </Field>
          <Field label="Starts at (optional)">
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground outline-none transition focus:border-accent [color-scheme:dark]"
            />
          </Field>
        </div>

        {/* Location */}
        <div>
          <FieldLabel className="mb-2.5 block">Location</FieldLabel>
          <div className="mb-3 flex gap-2">
            {(["in-person", "virtual"] as LocationMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setLocationMode(mode)}
                className={cn(
                  "flex-1 rounded-lg px-3 py-2.5 text-center text-sm font-bold transition-colors",
                  locationMode === mode
                    ? "border-[1.5px] border-accent bg-surface-raised text-foreground"
                    : "border border-border bg-background text-foreground-muted hover:text-foreground"
                )}
              >
                {mode === "in-person" ? "In person" : "Virtual"}
              </button>
            ))}
          </div>
          {locationMode === "in-person" ? (
            <div className="grid grid-cols-2 gap-4">
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="Venue name"
                className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground outline-none transition focus:border-accent placeholder:text-foreground-subtle placeholder:font-medium"
              />
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City, country"
                className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground outline-none transition focus:border-accent placeholder:text-foreground-subtle placeholder:font-medium"
              />
            </div>
          ) : (
            <input
              type="text"
              value={streamLink}
              onChange={(e) => setStreamLink(e.target.value)}
              placeholder="Streaming link (Zoom, YouTube, Instagram Live…)"
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground outline-none transition focus:border-accent placeholder:text-foreground-subtle placeholder:font-medium"
            />
          )}
        </div>

        {/* Description */}
        <Field label="Description">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            placeholder="What should attendees know about this event?"
            className="w-full resize-none rounded-xl border border-border bg-background px-4 py-3.5 text-sm leading-relaxed text-foreground outline-none transition focus:border-accent placeholder:text-foreground-subtle"
          />
        </Field>

        {/* Ticketing toggle */}
        <div
          className={cn(
            "flex items-center justify-between gap-4 rounded-2xl border p-5",
            ticketed ? "border-accent bg-surface-raised" : "border-border bg-surface"
          )}
        >
          <div>
            <p className="font-heading text-sm font-bold text-foreground">This is a ticketed event</p>
            <p className="mt-0.5 text-xs font-medium text-foreground-subtle">
              Set prices and how many places there are. People reserve now; you arrange payment with them.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={ticketed}
            aria-label="Ticketed event"
            onClick={() => setTicketed((v) => !v)}
            className={cn(
              "relative h-[26px] w-[46px] flex-shrink-0 rounded-full transition-colors",
              ticketed ? "bg-accent" : "bg-surface-overlay"
            )}
          >
            <span
              className={cn(
                "absolute top-[3px] h-5 w-5 rounded-full bg-white transition-all",
                ticketed ? "left-[23px]" : "left-[3px]"
              )}
            />
          </button>
        </div>

        {/* Ticket tiers */}
        {ticketed && (
          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-heading text-base font-bold text-foreground">Ticket types</p>
                <p className="mt-0.5 text-xs font-medium text-foreground-subtle">
                  Set a price and how many are available for each tier.
                </p>
              </div>
              <button
                type="button"
                onClick={addTier}
                className="flex flex-shrink-0 items-center gap-1.5 text-xs font-bold text-gold transition-colors hover:text-gold-hover"
              >
                <Plus size={13} />
                Add ticket type
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {tiers.map((tier) => (
                <div
                  key={tier.id}
                  className="grid grid-cols-[1.4fr_1fr_1fr_auto] items-end gap-3 rounded-xl border border-border-subtle bg-background p-3.5"
                >
                  <TierField label="Tier name">
                    <input
                      type="text"
                      value={tier.name}
                      onChange={(e) => updateTier(tier.id, "name", e.target.value)}
                      placeholder="e.g. General"
                      className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm font-semibold text-foreground outline-none transition focus:border-accent placeholder:text-foreground-subtle placeholder:font-medium"
                    />
                  </TierField>
                  <TierField label="Price">
                    <div className="flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-3 py-2 focus-within:border-accent">
                      <span className="font-heading text-sm font-bold text-accent">₦</span>
                      <input
                        type="number"
                        min={0}
                        value={tier.price}
                        onChange={(e) => updateTier(tier.id, "price", e.target.value)}
                        placeholder="0"
                        className="w-full min-w-0 bg-transparent font-heading text-sm font-bold text-accent outline-none"
                      />
                    </div>
                  </TierField>
                  <TierField label="Available">
                    <input
                      type="number"
                      min={0}
                      value={tier.available}
                      onChange={(e) => updateTier(tier.id, "available", e.target.value)}
                      placeholder="0"
                      className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 font-heading text-sm font-bold text-foreground outline-none transition focus:border-accent"
                    />
                  </TierField>
                  <button
                    type="button"
                    onClick={() => removeTier(tier.id)}
                    aria-label="Remove ticket tier"
                    disabled={tiers.length === 1}
                    className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border border-border-subtle text-foreground-subtle transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-4">
              <p className="text-xs font-semibold text-foreground-subtle">Total capacity across tiers</p>
              <p className="font-heading text-sm font-extrabold text-foreground">
                {totalCapacity.toLocaleString("en-NG")} tickets
              </p>
            </div>
          </div>
        )}

        {/* Escrow note */}
        {ticketed && (
          <div className="flex gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-surface-overlay">
              <ShieldCheck size={16} className="text-accent" />
            </span>
            <p className="text-xs leading-relaxed text-foreground-muted">
              Online payment isn&apos;t switched on yet, so nothing is charged when people reserve. You&apos;ll see how
              many places are taken, and buyers can message you to pay.
            </p>
          </div>
        )}
      </div>

      {/* Sticky footer */}
      <div className="sticky bottom-0 -mx-5 flex flex-col-reverse items-center gap-3 border-t border-border bg-surface px-5 py-4 sm:-mx-8 sm:flex-row sm:justify-between sm:px-8">
        {saveError || problem ? (
          <span role="status" className="text-xs font-medium text-red-400">
            {saveError ?? problem}
          </span>
        ) : (
          <span className="hidden text-xs font-medium text-foreground-subtle sm:inline">
            {bannerUploading ? "Uploading the banner…" : "Ready to publish."}
          </span>
        )}
        <div className="flex w-full items-center gap-2.5 sm:w-auto">
          <button
            type="button"
            onClick={() => save(true)}
            disabled={saving !== null || bannerUploading || !title.trim() || !startDate}
            className="flex-1 rounded-xl border border-border px-5 py-3 text-sm font-bold text-foreground transition-colors hover:bg-surface-overlay sm:flex-none"
          >
            {saving === "draft" ? "Saving…" : "Save draft"}
          </button>
          <button
            type="button"
            onClick={() => save(false)}
            disabled={!canSubmit || saving !== null || bannerUploading}
            className="flex-1 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
          >
            {saving === "publish" ? "Publishing…" : "Publish event"}
          </button>
        </div>
      </div>
    </div>
  );
}

function FieldLabel({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("text-xs font-bold uppercase tracking-wide text-foreground-muted", className)}>
      {children}
    </span>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="block">
      <FieldLabel className="mb-2 block">{label}</FieldLabel>
      {children}
    </label>
  );
}

function TierField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <span className="mb-1.5 block text-[11px] font-semibold text-foreground-subtle">{label}</span>
      {children}
    </div>
  );
}
