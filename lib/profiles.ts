import "server-only";
import { cache } from "react";
import { currentUser } from "@clerk/nextjs/server";
import { asUser, db, isUniqueViolation } from "@/lib/db";
import { isRole, type PublicUserMetadata } from "@/lib/roles";
import { normalizeUsername, usernameProblem, USERNAME_MAX } from "@/lib/username";

export interface Profile {
  userId: string;
  username: string;
  role: "artist" | "collector" | "admin";
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  createdAt: string;
  /** Artist details; empty for collectors. */
  discipline: string;
  location: string;
  availability: "open" | "enquiries" | "closed";
  instagram: string;
  twitter: string;
  linkedin: string;
  website: string;
  coverUrl: string | null;
  /** Standing now: a limit or suspension that has run out counts as active. */
  state: "active" | "limited" | "suspended" | "removed";
}

export interface Post {
  id: string;
  authorId: string;
  body: string;
  imageUrl: string | null;
  createdAt: string;
}

type Row = Record<string, unknown>;

function toProfile(r: Row): Profile {
  return {
    userId: r.user_id as string,
    username: r.username as string,
    role: r.role as Profile["role"],
    displayName: r.display_name as string,
    bio: r.bio as string,
    avatarUrl: (r.avatar_url as string | null) ?? null,
    createdAt: new Date(r.created_at as string).toISOString(),
    discipline: r.discipline as string,
    location: r.location as string,
    availability: r.availability as Profile["availability"],
    instagram: r.instagram as string,
    twitter: r.twitter as string,
    linkedin: r.linkedin as string,
    website: r.website as string,
    coverUrl: (r.cover_url as string | null) ?? null,
    state: ((r.state as string) ?? "active") as Profile["state"],
  };
}

function toPost(r: Row): Post {
  return {
    id: r.id as string,
    authorId: r.author_id as string,
    body: r.body as string,
    imageUrl: (r.image_url as string | null) ?? null,
    createdAt: new Date(r.created_at as string).toISOString(),
  };
}

export const getProfileByUsername = cache(async (username: string, viewerId: string | null = null) => {
  // Suspended and removed accounts have no public page, and neither do people who have blocked the viewer.
  const rows = await db()`select *, account_state(user_id) as state from profiles
                          where username = ${normalizeUsername(username)} and can_make(user_id)
                            and not has_blocked(user_id, ${viewerId})`;
  return rows[0] ? toProfile(rows[0]) : null;
});

/** Whether staff have verified this artist. */
export const isVerifiedArtist = cache(async (userId: string) => {
  const [r] = await db()`select is_verified(${userId}) as v`;
  return r?.v === true;
});

export const getProfileById = cache(async (userId: string) => {
  const rows = await db()`select *, account_state(user_id) as state from profiles where user_id = ${userId}`;
  return rows[0] ? toProfile(rows[0]) : null;
});

export async function getPostsByAuthor(userId: string, limit = 50, viewerId: string | null = null) {
  // Mature posts are only for their author and people who confirmed they are 18+ (Terms 5.3).
  const rows = await db()`
    select * from posts where author_id = ${userId} and hidden_at is null
      and (not mature or author_id = ${viewerId} or exists (select 1 from adult_confirmations where user_id = ${viewerId}))
    order by created_at desc limit ${limit}`;
  return rows.map(toPost);
}

/** A starting username from someone's name or email, made valid and short enough. */
function baseUsername(seed: string) {
  let base = normalizeUsername(seed)
    .normalize("NFKD")
    .replace(/[^a-z0-9_.]+/g, ".")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, USERNAME_MAX - 5);
  if (base.length < 3 || usernameProblem(base)) base = "member";
  return base;
}

/**
 * Returns the signed-in person's profile, creating it on first use with a
 * generated username (name or email, plus a number if that's taken).
 * Returns null if they're signed out or haven't picked an account type yet.
 */
export const ensureCurrentProfile = cache(async (): Promise<Profile | null> => {
  const user = await currentUser();
  if (!user) return null;
  const existing = await getProfileById(user.id);
  if (existing) return existing;

  const role = (user.publicMetadata as PublicUserMetadata).role;
  if (!isRole(role) || role === "admin") return null;

  const displayName = (user.fullName ?? "").slice(0, 80);
  const base = baseUsername(user.username || user.fullName || user.primaryEmailAddress?.emailAddress.split("@")[0] || "");

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = attempt === 0 ? base : `${base}${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      await asUser(user.id, (sql) => [
        sql`insert into profiles (user_id, username, role, display_name)
            values (${user.id}, ${candidate}, ${role}, ${displayName})
            on conflict (user_id) do nothing`,
      ]);
      // Read it back with the owner connection (getProfileById is cached as "none" for this request).
      // A parallel request may have created it first, which is fine.
      const [created] = await db()`select * from profiles where user_id = ${user.id}`;
      return created ? toProfile(created) : null;
    } catch (err) {
      if (!isUniqueViolation(err, "profiles_username_key")) throw err;
    }
  }
  throw new Error("Couldn't pick a free username");
});
