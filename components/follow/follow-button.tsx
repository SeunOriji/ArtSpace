"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, UserPlus } from "lucide-react";
import { setFollow } from "@/app/actions/follows";
import { cn } from "@/lib/utils";

/**
 * Follow or unfollow an artist. Changes show at once and undo if saving fails.
 * Signed out, it links to sign-in and back.
 */
export function FollowButton({
  username,
  following: initial,
  signedIn,
  className,
  compact,
}: {
  username: string;
  following: boolean;
  signedIn: boolean;
  className?: string;
  /** A smaller button, for lists. */
  compact?: boolean;
}) {
  const [following, setFollowing] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const size = compact ? 13 : 15;

  if (!signedIn) {
    return (
      <Link href={`/sign-in?redirect_url=${encodeURIComponent(`/u/${username}`)}`} className={className}>
        <UserPlus size={size} className="text-gold" />
        Follow
      </Link>
    );
  }

  function toggle() {
    const next = !following;
    setFollowing(next);
    setError(null);
    start(async () => {
      const result = await setFollow(username, next).catch(() => ({ ok: false as const, error: "Check your connection." }));
      if (!result.ok) {
        setFollowing(!next);
        setError(result.error);
      } else router.refresh();
    });
  }

  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={following}
        className={cn(className, following && "border-gold text-gold")}
      >
        {following ? <Check size={size} className="text-gold" /> : <UserPlus size={size} className="text-gold" />}
        {following ? "Following" : "Follow"}
      </button>
      {error && (
        <span role="alert" className="mt-1 text-xs text-red-400">
          {error}
        </span>
      )}
    </span>
  );
}
