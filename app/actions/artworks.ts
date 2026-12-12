"use server";

import { revalidatePath } from "next/cache";
import { del } from "@vercel/blob";
import { asUser } from "@/lib/db";
import { ensureCurrentProfile } from "@/lib/profiles";
import { getArtwork, MEDIUMS, type Medium, type ProcessShot } from "@/lib/artworks-db";
import { isOwnUpload } from "@/lib/uploads";
import { notifyAfter, workPublished } from "@/lib/notify";
import { standingError } from "@/lib/standing";

export interface ArtworkInput {
  title: string;
  description: string;
  medium: Medium;
  materials: string;
  year: number | null;
  dimensions: string;
  editionSize: number | null;
  forSale: boolean;
  /** Artistic nudity or graphic themes: shown only to people who confirmed they are 18+ (Terms 5.3). */
  mature?: boolean;
  price: number | null;
  imageUrl: string;
  processShots: ProcessShot[];
  craftVideoUrl: string | null;
  /** For an edition: when it goes on sale, as an ISO time. Null to sell it straight away. */
  releaseAt?: string | null;
}

export type SaveResult = { error: string } | { id: string };

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/** A photo in the artist's works folder (not a video). */
const isWorkPhoto = (url: string, userId: string) => isOwnUpload(url, "works", userId) && !url.includes("/videos/");
/** A video in the artist's works/<userId>/videos/ folder. */
const isWorkVideo = (url: string, userId: string) =>
  isOwnUpload(url, "works", userId) && new URL(url).pathname.startsWith(`/works/${userId}/videos/`);

/** Checks everything an artist sent. Anyone can send their own request, so nothing from the form is trusted. */
function validate(input: ArtworkInput, userId: string, publish: boolean): { error: string } | { value: ArtworkInput } {
  const title = text(input.title, 121);
  if (!title) return { error: "Give the work a title." };
  if (title.length > 120) return { error: "Keep the title to 120 characters or fewer." };
  if (!(input.medium in MEDIUMS)) return { error: "Choose a medium." };

  const year = input.year === null || input.year === undefined ? null : Number(input.year);
  const thisYear = new Date().getFullYear();
  if (year !== null && (!Number.isInteger(year) || year < 1900 || year > thisYear)) {
    return { error: `Enter a year between 1900 and ${thisYear}.` };
  }

  const editionSize = input.editionSize === null || input.editionSize === undefined ? null : Number(input.editionSize);
  if (editionSize !== null && (!Number.isInteger(editionSize) || editionSize < 2 || editionSize > 1000)) {
    return { error: "An edition is between 2 and 1,000 copies. Leave it empty for an original." };
  }

  const forSale = Boolean(input.forSale);
  const price = input.price === null || input.price === undefined || String(input.price) === "" ? null : Number(input.price);
  if (price !== null && (!Number.isInteger(price) || price < 1 || price > 1_000_000_000)) {
    return { error: "Enter a price in whole naira, up to ₦1,000,000,000." };
  }

  if (!isWorkPhoto(String(input.imageUrl ?? ""), userId)) return { error: "Add a photo of the work." };

  const shots = Array.isArray(input.processShots) ? input.processShots : [];
  if (shots.length > 8) return { error: "Add up to 8 process shots." };
  const processShots: ProcessShot[] = [];
  for (const shot of shots) {
    if (!isWorkPhoto(String(shot?.url ?? ""), userId)) return { error: "A process shot didn't upload. Add it again." };
    processShots.push({ url: shot.url, label: text(shot.label, 24) });
  }

  const craftVideoUrl = input.craftVideoUrl ? String(input.craftVideoUrl) : null;
  if (craftVideoUrl && !isWorkVideo(craftVideoUrl, userId)) return { error: "The video didn't upload. Add it again." };

  if (publish && forSale) {
    if (price === null) return { error: "Enter a price to list this work for sale." };
    if (!craftVideoUrl) return { error: "Add a Proof-of-Craft video to list this work for sale." };
  }

  let releaseAt: string | null = null;
  if (input.releaseAt) {
    const t = new Date(String(input.releaseAt)).getTime();
    if (Number.isNaN(t)) return { error: "Pick a release date and time." };
    if (editionSize === null || !forSale) return { error: "Only editions for sale can have a release time." };
    if (t > Date.now() + 365 * 24 * 60 * 60 * 1000) return { error: "Pick a release within the next year." };
    // A time in the past just means it's on sale already.
    releaseAt = t > Date.now() ? new Date(t).toISOString() : null;
  }

  return {
    value: {
      title,
      description: text(input.description, 2000),
      medium: input.medium,
      materials: text(input.materials, 80),
      year,
      dimensions: text(input.dimensions, 60),
      editionSize,
      forSale,
      mature: Boolean(input.mature),
      price,
      imageUrl: input.imageUrl,
      processShots,
      craftVideoUrl,
      releaseAt,
    },
  };
}

/** Creates a work, or updates one of the artist's own (id). `publish` lists it; otherwise it's kept as a draft. */
export async function saveArtwork(input: ArtworkInput, publish: boolean, id?: string): Promise<SaveResult> {
  const profile = await ensureCurrentProfile();
  if (!profile) return { error: "Your session has ended. Sign in again." };
  if (profile.role !== "artist") return { error: "Only artists can add works." };
  {
    const blocked = await standingError(profile.userId, "make");
    if (blocked) return { error: blocked };
  }

  const checked = validate(input, profile.userId, publish);
  if ("error" in checked) return checked;
  const w = checked.value;
  const status = publish ? "published" : "draft";
  const shots = JSON.stringify(w.processShots);

  let savedId: string;
  let newlyListed = publish;
  if (id) {
    const existing = await getArtwork(id, profile.userId);
    if (!existing || existing.artistId !== profile.userId) return { error: "That work wasn't found." };
    if (existing.status === "sold") return { error: "Sold works can't be changed." };
    newlyListed = publish && existing.status === "draft";
    const [rows] = await asUser(profile.userId, (sql) => [
      sql`update artworks set
            status = ${status}, title = ${w.title}, description = ${w.description}, medium = ${w.medium},
            materials = ${w.materials}, year = ${w.year}, dimensions = ${w.dimensions}, edition_size = ${w.editionSize},
            for_sale = ${w.forSale}, mature = ${w.mature}, price = ${w.price}, image_url = ${w.imageUrl}, process_shots = ${shots}::jsonb,
            craft_video_url = ${w.craftVideoUrl}, release_at = ${w.releaseAt ?? null}, updated_at = now(),
            published_at = case when ${publish} then coalesce(published_at, now()) else null end
          where id = ${id} and artist_id = ${profile.userId}
          returning id`,
    ]);
    if (!rows[0]) return { error: "That work wasn't found." };
    savedId = id;

    // Remove files the work no longer uses.
    const kept = new Set([w.imageUrl, w.craftVideoUrl, ...w.processShots.map((s) => s.url)]);
    const old = [existing.imageUrl, existing.craftVideoUrl, ...existing.processShots.map((s) => s.url)];
    const unused = old.filter((u): u is string => !!u && !kept.has(u) && isOwnUpload(u, "works", profile.userId));
    if (unused.length) await del(unused).catch(() => {});
  } else {
    const [rows] = await asUser(profile.userId, (sql) => [
      sql`insert into artworks (artist_id, status, title, description, medium, materials, year, dimensions,
            edition_size, for_sale, mature, price, image_url, process_shots, craft_video_url, published_at, release_at)
          values (${profile.userId}, ${status}, ${w.title}, ${w.description}, ${w.medium}, ${w.materials}, ${w.year},
            ${w.dimensions}, ${w.editionSize}, ${w.forSale}, ${w.mature}, ${w.price}, ${w.imageUrl}, ${shots}::jsonb,
            ${w.craftVideoUrl}, ${publish ? new Date().toISOString() : null}, ${w.releaseAt ?? null})
          returning id`,
    ]);
    savedId = rows[0].id as string;
  }

  revalidateWorkPages(profile.username, savedId);
  // Followers hear about a work once, the first time it's listed.
  if (newlyListed) notifyAfter(() => workPublished(savedId));
  return { id: savedId };
}

/** Deletes one of the artist's own works that hasn't sold, and its files. */
export async function deleteArtwork(id: string): Promise<{ error: string | null }> {
  const profile = await ensureCurrentProfile();
  if (!profile) return { error: "Your session has ended. Sign in again." };
  const work = await getArtwork(id, profile.userId);
  if (!work || work.artistId !== profile.userId) return { error: "That work wasn't found." };
  if (work.status === "sold") return { error: "Sold works stay on your record." };

  await asUser(profile.userId, (sql) => [sql`delete from artworks where id = ${id} and artist_id = ${profile.userId}`]);
  const files = [work.imageUrl, work.craftVideoUrl, ...work.processShots.map((s) => s.url)].filter(
    (u): u is string => !!u && isOwnUpload(u, "works", profile.userId)
  );
  if (files.length) await del(files).catch(() => {});

  revalidateWorkPages(profile.username, id);
  return { error: null };
}

function revalidateWorkPages(username: string, id: string) {
  revalidatePath("/dashboard/portfolio");
  revalidatePath(`/works/${id}`);
  revalidatePath(`/u/${username}`);
  revalidatePath("/collector/marketplace");
  revalidatePath("/collector");
}
