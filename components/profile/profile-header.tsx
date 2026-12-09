import type { ReactNode } from "react";
import Image from "next/image";
import { BadgeCheck, Globe, Instagram, Linkedin, Twitter } from "lucide-react";
import type { Profile } from "@/lib/profiles";
import { joinedOn } from "./format";
import { Avatar } from "./avatar";

const availability = {
  open: { label: "Open to commissions", dot: "bg-emerald-400" },
  enquiries: { label: "Taking enquiries", dot: "bg-gold" },
  closed: { label: "Not taking commissions", dot: "bg-foreground-subtle" },
} as const;

const roleLabel = { artist: "Artist", collector: "Collector", admin: "ArtSpace team" } as const;

/** Name, username and bio at the top of a profile, on the owner's page and the public one. */
export function ProfileHeader({
  profile,
  postCount,
  actions,
  photoControl,
  verified = false,
  followers,
}: {
  profile: Profile;
  /** Staff have checked this artist's identity and studio. */
  verified?: boolean;
  /** Artists only: how many people follow them. */
  followers?: number;
  postCount: number;
  actions?: ReactNode;
  /** Replaces the plain photo, on the owner's own page, with one they can change. */
  photoControl?: ReactNode;
}) {
  const name = profile.displayName || profile.username;
  return (
    <section className="relative overflow-hidden rounded-3xl border border-border bg-surface">
      {profile.coverUrl ? (
        <div className="relative h-32 sm:h-44">
          <Image src={profile.coverUrl} alt="" fill priority sizes="760px" className="object-cover" />
        </div>
      ) : (
        /* A warm band across the top: the profile's one decorative element. */
        <div aria-hidden className="h-24 bg-[radial-gradient(120%_140%_at_0%_0%,rgba(204,107,69,0.35),transparent_60%),radial-gradient(90%_120%_at_100%_0%,rgba(221,169,74,0.22),transparent_55%)] sm:h-28" />
      )}
      <div className="px-5 pb-6 sm:px-8 sm:pb-8">
        <div className="-mt-11 flex flex-wrap items-end justify-between gap-4">
          {photoControl ?? <ProfilePhoto name={name} url={profile.avatarUrl} />}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>

        <h1 className="mt-4 flex flex-wrap items-center gap-2 font-heading text-2xl font-extrabold text-foreground sm:text-3xl">
          {name}
          {verified && (
            <span
              title="ArtSpace checked this artist's identity and studio"
              className="inline-flex items-center gap-1 rounded-full border border-gold px-2.5 py-1 font-sans text-[11px] font-bold text-gold"
            >
              <BadgeCheck size={13} aria-hidden />
              Verified artist
            </span>
          )}
        </h1>
        <p className="mt-1 text-sm font-semibold text-gold">@{profile.username}</p>
        {profile.role === "artist" && (profile.discipline || profile.location) && (
          <p className="mt-2 text-sm text-foreground-muted">
            {[profile.discipline, profile.location].filter(Boolean).join(", ")}
          </p>
        )}

        {profile.bio && (
          <p className="mt-4 max-w-2xl whitespace-pre-line text-[15px] leading-relaxed text-foreground-muted">
            {profile.bio}
          </p>
        )}

        <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <div className="flex gap-1.5">
            <dt className="text-foreground-subtle">{roleLabel[profile.role]} since</dt>
            <dd className="font-semibold text-foreground">{joinedOn(profile.createdAt)}</dd>
          </div>
          <div className="flex gap-1.5">
            <dd className="font-semibold text-foreground">{postCount}</dd>
            <dt className="text-foreground-subtle">{postCount === 1 ? "post" : "posts"}</dt>
          </div>
          {followers !== undefined && (
            <div className="flex gap-1.5">
              <dd className="font-semibold text-foreground">{followers}</dd>
              <dt className="text-foreground-subtle">{followers === 1 ? "follower" : "followers"}</dt>
            </div>
          )}
          {profile.role === "artist" && (
            <div className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${availability[profile.availability].dot}`} />
              <span className="font-semibold text-foreground">{availability[profile.availability].label}</span>
            </div>
          )}
        </dl>

        <ProfileLinks profile={profile} />
      </div>
    </section>
  );
}

export function ProfilePhoto({ name, url }: { name: string; url: string | null }) {
  return (
    <Avatar
      name={name}
      url={url}
      sizes="88px"
      eager
      className="h-[88px] w-[88px] rounded-2xl border-4 border-surface bg-gradient-to-br from-accent to-gold font-heading text-3xl font-extrabold text-background"
    />
  );
}

/** The artist's own links. Built from saved handles, so only known sites are linked. */
function ProfileLinks({ profile }: { profile: Profile }) {
  const links = [
    profile.instagram && { label: `@${profile.instagram}`, href: `https://instagram.com/${profile.instagram}`, icon: Instagram },
    profile.twitter && { label: `@${profile.twitter}`, href: `https://x.com/${profile.twitter}`, icon: Twitter },
    profile.linkedin && { label: "LinkedIn", href: profile.linkedin, icon: Linkedin },
    profile.website && { label: profile.website.replace(/^https:\/\/(www\.)?/, ""), href: profile.website, icon: Globe },
  ].filter((l): l is { label: string; href: string; icon: typeof Globe } => Boolean(l));
  if (!links.length) return null;
  return (
    <ul className="mt-5 flex flex-wrap gap-2">
      {links.map(({ label, href, icon: Icon }) => (
        <li key={href}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className="inline-flex max-w-[240px] items-center gap-2 rounded-lg border border-border-subtle bg-surface-raised px-3 py-1.5 text-sm font-semibold text-foreground transition-colors hover:border-border"
          >
            <Icon size={14} className="flex-shrink-0 text-gold" />
            <span className="truncate">{label}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
