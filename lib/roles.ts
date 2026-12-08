/** The two kinds of account people can choose. Admin is never self-selected. */
export const SELF_SERVE_ROLES = ["artist", "collector"] as const;
export type SelfServeRole = (typeof SELF_SERVE_ROLES)[number];
export type Role = SelfServeRole | "admin";

export const HOME_BY_ROLE: Record<Role, string> = {
  artist: "/dashboard",
  collector: "/collector",
  admin: "/dashboard",
};

export function isRole(value: unknown): value is Role {
  return value === "artist" || value === "collector" || value === "admin";
}

export function isSelfServeRole(value: unknown): value is SelfServeRole {
  return value === "artist" || value === "collector";
}

/** Fields kept in Clerk's public metadata (readable by the user, writable only by the server). */
export interface PublicUserMetadata {
  role?: Role;
  plan?: "free" | "studio" | "gallery";
  termsVersion?: string;
  termsAcceptedAt?: string;
}
