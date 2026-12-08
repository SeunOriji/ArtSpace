"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { asUser, isUniqueViolation } from "@/lib/db";
import { ensureCurrentProfile } from "@/lib/profiles";
import { del } from "@vercel/blob";
import { isOwnUpload } from "@/lib/uploads";
import { normalizeUsername, usernameProblem } from "@/lib/username";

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

  const body = String(form.get("body") ?? "").trim();
  const imageUrl = String(form.get("imageUrl") ?? "").trim() || null;

  if (body.length > 1000) return { error: "Keep posts to 1,000 characters or fewer." };
  if (!body && !imageUrl) return { error: "Write something or add a photo." };
  if (imageUrl && !isOwnUpload(imageUrl, "posts", profile.userId)) return { error: "That photo couldn't be used. Upload it again." };

  await asUser(profile.userId, (sql) => [
    sql`insert into posts (author_id, body, image_url) values (${profile.userId}, ${body}, ${imageUrl})`,
  ]);

  revalidatePath(`/u/${profile.username}`);
  revalidatePath("/collector/profile");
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
