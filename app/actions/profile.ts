"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { asUser, isUniqueViolation } from "@/lib/db";
import { ensureCurrentProfile } from "@/lib/profiles";
import { del } from "@vercel/blob";
import { isOwnUpload } from "@/lib/uploads";
import { normalizeUsername, usernameProblem } from "@/lib/username";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";
import { standingError } from "@/lib/standing";

export type FormState = { error: string | null; ok?: boolean };

const SIGNED_OUT = { error: "Your session has ended. Sign in again." };

/** Saves username, display name and bio. Usernames are unique across ArtSpace. */
export async function updateProfile(_prev: FormState, form: FormData): Promise<FormState> {
  const profile = await ensureCurrentProfile();
  if (!profile) return SIGNED_OUT;

  const username = normalizeUsername(String(form.get("username") ?? ""));
  const displayName = String(form.get("displayName") ?? "").trim();
  const bio = String(form.get("bio") ?? "").trim();

  const problem = usernameProblem(username);
  if (problem) return { error: problem };
  if (displayName.length > 80) return { error: "Keep your name to 80 characters or fewer." };
  if (bio.length > 280) return { error: "Keep your bio to 280 characters or fewer." };

  try {
    await asUser(profile.userId, (sql) => [
      sql`update profiles
          set username = ${username}, display_name = ${displayName}, bio = ${bio}, updated_at = now()
          where user_id = ${profile.userId}`,
    ]);
  } catch (err) {
    if (isUniqueViolation(err, "profiles_username_key")) return { error: "That username is taken. Try another." };
    throw err;
  }

  revalidatePath(`/u/${profile.username}`);
  revalidatePath(`/u/${username}`);
  revalidatePath("/collector/profile");
  revalidatePath("/dashboard/portfolio");
  return { error: null, ok: true };
}

/** Whether a username is free, for the hint under the field. The save still decides. */
export async function checkUsername(input: string): Promise<{ available: boolean; reason?: string }> {
  const profile = await ensureCurrentProfile();
  if (!profile) return { available: false, reason: SIGNED_OUT.error };
  const username = normalizeUsername(input);
  const problem = usernameProblem(username);
  if (problem) return { available: false, reason: problem };
  if (username === profile.username) return { available: true };
  const [rows] = await asUser(profile.userId, (sql) => [
    sql`select 1 from profiles where username = ${username}`,
  ]);
  return rows.length ? { available: false, reason: "That username is taken." } : { available: true };
}

/** Publishes a post with text, a photo, or both. */
export async function createPost(_prev: FormState, form: FormData): Promise<FormState> {
  const profile = await ensureCurrentProfile();
  if (!profile) return SIGNED_OUT;
  {
    const blocked = await standingError(profile.userId, "make");
    if (blocked) return { error: blocked };
  }
  if (!(await allow(profile.userId, "post"))) return { error: SLOW_DOWN };

  const body = String(form.get("body") ?? "").trim();
  const imageUrl = String(form.get("imageUrl") ?? "").trim() || null;
  const mature = form.get("mature") === "on";

  if (body.length > 1000) return { error: "Keep posts to 1,000 characters or fewer." };
  if (!body && !imageUrl) return { error: "Write something or add a photo." };
  if (imageUrl && !isOwnUpload(imageUrl, "posts", profile.userId)) return { error: "That photo couldn't be used. Upload it again." };

  await asUser(profile.userId, (sql) => [
    sql`insert into posts (author_id, body, image_url, mature) values (${profile.userId}, ${body}, ${imageUrl}, ${mature})`,
  ]);

  revalidatePath(`/u/${profile.username}`);
  revalidatePath("/collector/profile");
  revalidatePath("/collector");
  revalidatePath("/dashboard/feed");
  return { error: null, ok: true };
}

/** Deletes one of your own posts. Row-level security ignores anyone else's. */
export async function deletePost(postId: string): Promise<FormState> {
  const { userId } = await auth();
  if (!userId) return SIGNED_OUT;
  if (!/^[0-9a-f-]{36}$/i.test(postId)) return { error: "That post wasn't found." };
  const profile = await ensureCurrentProfile();
  await asUser(userId, (sql) => [sql`delete from posts where id = ${postId} and author_id = ${userId}`]);
  if (profile) revalidatePath(`/u/${profile.username}`);
  revalidatePath("/collector/profile");
  revalidatePath("/collector");
  revalidatePath("/dashboard/feed");
  return { error: null, ok: true };
}

/** Sets or removes (null) the profile photo, and deletes the old file. */
export async function setAvatar(url: string | null): Promise<FormState> {
  const profile = await ensureCurrentProfile();
  if (!profile) return SIGNED_OUT;
  if (url !== null && !isOwnUpload(url, "avatars", profile.userId)) {
    return { error: "That photo couldn't be used. Upload it again." };
  }

  await asUser(profile.userId, (sql) => [
    sql`update profiles set avatar_url = ${url}, updated_at = now() where user_id = ${profile.userId}`,
  ]);

  const old = profile.avatarUrl;
  if (old && old !== url && isOwnUpload(old, "avatars", profile.userId)) {
    await del(old).catch(() => {}); // a leftover file is harmless
  }

  revalidatePath(`/u/${profile.username}`);
  revalidatePath("/collector", "layout");
  revalidatePath("/dashboard", "layout");
  return { error: null, ok: true };
}

export interface ArtistDetails {
  discipline: string;
  location: string;
  availability: "open" | "enquiries" | "closed";
  instagram: string;
  twitter: string;
  linkedin: string;
  website: string;
  /** Unchanged when undefined; removed when null. */
  coverUrl?: string | null;
}

/** Turns "@name", "instagram.com/name" or a full link into just the handle. */
function handle(input: string, site: RegExp) {
  return input.trim().replace(site, "").replace(/^@/, "").replace(/[/?#].*$/, "");
}

/** A link people typed, as https://… or empty. Returns null for anything that isn't a plain web address. */
function webLink(input: string): string | null {
  const value = input.trim();
  if (!value) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".") || url.username || url.password) return null;
    url.protocol = "https:";
    return url.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

/** Saves an artist's discipline, location, availability, links and cover photo. */
export async function updateArtistDetails(details: ArtistDetails): Promise<FormState> {
  const profile = await ensureCurrentProfile();
  if (!profile) return SIGNED_OUT;
  if (profile.role !== "artist") return { error: "Only artists have these details." };

  const discipline = String(details.discipline ?? "").trim().slice(0, 60);
  const location = String(details.location ?? "").trim().slice(0, 80);
  const availability = details.availability;
  if (!["open", "enquiries", "closed"].includes(availability)) return { error: "Choose your availability." };

  const instagram = handle(String(details.instagram ?? ""), /^(https?:\/\/)?(www\.)?instagram\.com\//i);
  const twitter = handle(String(details.twitter ?? ""), /^(https?:\/\/)?(www\.)?(twitter|x)\.com\//i);
  if (!/^[A-Za-z0-9_.]{0,30}$/.test(instagram)) return { error: "Enter your Instagram username, like amara.makes." };
  if (!/^[A-Za-z0-9_]{0,15}$/.test(twitter)) return { error: "Enter your X username, like amaramakes." };

  const linkedin = webLink(String(details.linkedin ?? ""));
  const website = webLink(String(details.website ?? ""));
  if (linkedin === null || linkedin.length > 200 || (linkedin && !/^https:\/\/([a-z]+\.)?linkedin\.com\//i.test(linkedin))) {
    return { error: "Enter your LinkedIn link, like linkedin.com/in/your-name." };
  }
  if (website === null || website.length > 200) return { error: "Enter your website address, like yourname.com." };

  const coverUrl = details.coverUrl;
  if (coverUrl && !isOwnUpload(coverUrl, "covers", profile.userId)) {
    return { error: "That cover photo couldn't be used. Upload it again." };
  }
  const newCover = coverUrl === undefined ? profile.coverUrl : coverUrl;

  await asUser(profile.userId, (sql) => [
    sql`update profiles set
          discipline = ${discipline}, location = ${location}, availability = ${availability},
          instagram = ${instagram}, twitter = ${twitter}, linkedin = ${linkedin}, website = ${website},
          cover_url = ${newCover}, updated_at = now()
        where user_id = ${profile.userId}`,
  ]);

  const old = profile.coverUrl;
  if (old && old !== newCover && isOwnUpload(old, "covers", profile.userId)) await del(old).catch(() => {});

  revalidatePath(`/u/${profile.username}`);
  revalidatePath("/dashboard", "layout");
  return { error: null, ok: true };
}
