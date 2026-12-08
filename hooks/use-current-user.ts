"use client";

import { useUser } from "@clerk/nextjs";
import { isRole, type PublicUserMetadata, type Role } from "@/lib/roles";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  imageUrl: string;
  role: Role | null;
  plan: "free" | "studio" | "gallery";
}

/** The signed-in user from Clerk, or null while loading or signed out. */
export function useCurrentUser(): CurrentUser | null {
  const { user } = useUser();
  if (!user) return null;
  const meta = user.publicMetadata as PublicUserMetadata;
  return {
    id: user.id,
    name: user.fullName || user.username || user.primaryEmailAddress?.emailAddress.split("@")[0] || "",
    email: user.primaryEmailAddress?.emailAddress ?? "",
    imageUrl: user.imageUrl,
    role: isRole(meta.role) ? meta.role : null,
    plan: meta.plan ?? "free",
  };
}
