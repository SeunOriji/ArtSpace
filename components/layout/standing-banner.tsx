import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { getStanding } from "@/lib/standing";
import { APPEAL_DAYS } from "@/lib/moderation";

/** Shown at the top of the signed-in areas when ArtSpace has limited, suspended or removed the account. */
export async function StandingBanner() {
  const { userId } = await auth();
  if (!userId) return null;
  const s = await getStanding(userId);
  if (s.state === "active") return null;

  const until = s.until ? new Date(s.until).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : null;
  const what =
    s.state === "limited"
      ? `You can't comment or message${until ? ` until ${until}` : ""}.`
      : s.state === "suspended"
        ? `Your account is suspended${until ? ` until ${until}` : ""}. You can't post, list, sell or message, and your work is hidden.`
        : "Your account has been removed.";

  return (
    <div role="status" className="border-b border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-foreground sm:px-6">
      <p className="font-semibold">{what}</p>
      {s.note && <p className="mt-0.5 text-foreground-muted">The reviewer wrote: “{s.note}”</p>}
      <p className="mt-0.5 text-foreground-muted">
        If you think this is a mistake, you can appeal within {APPEAL_DAYS} days of the notice we emailed you.{" "}
        <Link href="/appeal" className="font-semibold text-accent hover:text-accent-hover">
          Appeal this decision
        </Link>
      </p>
    </div>
  );
}
