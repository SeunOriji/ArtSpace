"use client";

import type { FormEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bell, Search } from "lucide-react";
import { useNotificationsStore } from "@/store/notifications.store";
import { useHasMounted } from "@/hooks/use-has-mounted";

const styles = ["Painting", "Sculpture", "Textile", "Ceramic", "Photography", "Mixed media"];

/** The Discover page's frame: search, notifications and the side rail around the feed. */
export function DiscoverView({ feed, rail, signedIn }: { feed: ReactNode; rail: ReactNode; signedIn: boolean }) {
  const router = useRouter();
  const hasMounted = useHasMounted();
  const unreadCount = useNotificationsStore((s) => s.unreadCount());

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    router.push(q ? `/collector/marketplace?q=${encodeURIComponent(q)}` : "/collector/marketplace");
  }

  return (
    <div className="flex min-h-full">
      <div className="min-w-0 flex-1 xl:border-r xl:border-border">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-md lg:px-6">
          <h1 className="font-heading text-lg font-extrabold text-foreground lg:hidden">Discover</h1>
          <form className="hidden max-w-sm flex-1 lg:block" role="search" onSubmit={handleSearch}>
            <label htmlFor="collector-search" className="sr-only">
              Search artists, works, styles
            </label>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground-subtle" />
              <input
                id="collector-search"
                name="q"
                type="search"
                placeholder="Search artists, works, styles…"
                className="w-full rounded-xl border border-border bg-surface py-2 pl-9 pr-4 text-sm text-foreground placeholder-foreground-subtle outline-none transition focus:border-accent"
              />
            </div>
          </form>
          <div className="ml-auto flex items-center gap-3">
            <Link
              href="/collector/marketplace"
              aria-label="Search the marketplace"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-foreground-muted transition-colors hover:text-foreground lg:hidden"
            >
              <Search size={17} />
            </Link>
            {signedIn && (
              <Link
                href="/dashboard/notifications"
                aria-label={hasMounted && unreadCount > 0 ? `Notifications, ${unreadCount} new` : "Notifications"}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-foreground-muted transition-colors hover:bg-surface-raised hover:text-foreground"
              >
                <Bell size={17} />
                {hasMounted && unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-accent px-1 font-heading text-[10px] font-extrabold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
            )}
          </div>
        </header>

        <div className="mx-auto max-w-[720px] px-4 py-5 lg:px-6 lg:py-6">{feed}</div>
      </div>

      <aside className="hidden w-[300px] flex-shrink-0 xl:block">
        <div className="sticky top-0 flex flex-col gap-5 p-5">
          {rail}
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h3 className="mb-3 text-sm font-bold text-foreground">Browse by medium</h3>
            <div className="flex flex-wrap gap-2">
              {styles.map((s) => (
                <Link
                  key={s}
                  href={`/collector/marketplace?q=${encodeURIComponent(s)}`}
                  className="rounded-full bg-accent/10 px-3 py-1.5 text-xs font-semibold text-gold transition-colors hover:bg-accent/20"
                >
                  {s}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
