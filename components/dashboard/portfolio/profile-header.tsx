"use client";

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import Image from "next/image";
import { cn, initialsFromName } from "@/lib/utils";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { defaultProfile, useProfileStore } from "@/store/profile.store";
import { EditProfileModal, type AccountProfile } from "./edit-profile-modal";

const availabilityLabel = {
  open: { label: "Open to commissions", dot: "bg-emerald-400" },
  enquiries: { label: "Enquiries only", dot: "bg-gold" },
  closed: { label: "Closed to commissions", dot: "bg-foreground-subtle" },
} as const;

/** `account` is the saved public profile (username, name, bio); the rest is still kept in this browser. */
export function ProfileHeader({ account }: { account: AccountProfile | null }) {
  const hasMounted = useHasMounted();
  const stored = useProfileStore((s) => s.profile);
  const local = hasMounted ? stored : defaultProfile;
  const profile = account
    ? {
        ...local,
        username: account.username,
        displayName: account.displayName || local.displayName,
        bio: account.bio || local.bio,
        avatar: account.avatarUrl ?? undefined,
      }
    : local;
  const availability = availabilityLabel[profile.availability];

  return (
    <div className="overflow-hidden rounded-2xl border border-border">
      <div className="relative h-28 bg-gradient-to-br from-surface-overlay to-surface-raised sm:h-36">
        {profile.cover && <Image src={profile.cover} alt="" fill unoptimized className="object-cover" />}
      </div>

      <div className="bg-surface px-5 pb-6 sm:px-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="-mt-10 flex items-end gap-4 sm:-mt-11">
            <div className="relative flex h-20 w-20 flex-none items-center justify-center overflow-hidden rounded-2xl border-4 border-surface bg-gradient-to-br from-accent to-gold font-heading text-2xl font-extrabold text-background sm:h-24 sm:w-24 sm:text-3xl">
              {profile.avatar ? (
                <Image src={profile.avatar} alt={profile.displayName} fill unoptimized className="object-cover" />
              ) : (
                initialsFromName(profile.displayName)
              )}
            </div>
            <div className="pb-1">
              <div className="flex items-center gap-2">
                <h1 className="font-heading text-xl font-extrabold text-foreground sm:text-2xl">
                  {profile.displayName}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-gold bg-surface-raised px-2.5 py-1 text-[11px] font-bold text-gold">
                  <CheckCircle2 size={12} />
                  Verified
                </span>
              </div>
              <p className="mt-0.5 text-sm text-foreground-muted">
                {[profile.discipline, profile.location].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 pb-1">
            <EditProfileModal account={account} />
            <Link
              href={account ? `/u/${account.username}` : "/artists"}
              className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised"
            >
              View public page →
            </Link>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-foreground-muted">
          <span>
            <strong className="font-heading font-extrabold text-foreground">18</strong> Works
          </span>
          <span>
            <strong className="font-heading font-extrabold text-foreground">1,240</strong> Followers
          </span>
          <span>
            <strong className="font-heading font-extrabold text-foreground">86</strong> Following
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-full", availability.dot)} />
            {availability.label}
          </span>
        </div>
      </div>
    </div>
  );
}
