"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { Bell, Search, Upload, ShoppingBag, Palette, BarChart2, LogOut } from "lucide-react";
import { useNotificationsStore } from "@/store/notifications.store";
import { useCommissionsStore } from "@/store/commissions.store";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { useSignOut } from "@/hooks/use-sign-out";
import { initialsFromName } from "@/lib/utils";
import { Avatar } from "@/components/profile/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const moreLinks = [
  { label: "Marketplace", href: "/dashboard/marketplace", icon: ShoppingBag },
  { label: "Commissions", href: "/dashboard/commissions", icon: Palette },
  { label: "Analytics", href: "/dashboard/analytics", icon: BarChart2 },
];

/** Shown until the persisted session loads, and for the signed-out demo. */
const DEMO_ARTIST_NAME = "Amara Okonkwo";

export function Topbar({ avatarUrl }: { avatarUrl: string | null }) {
  const hasMounted = useHasMounted();
  const userName = useCurrentUser()?.name;
  const artistName = (hasMounted && userName) || DEMO_ARTIST_NAME;
  const artistInitials = initialsFromName(artistName);
  const unreadCount = useNotificationsStore((s) => s.unreadCount());
  const newCommissionsCount = useCommissionsStore((s) => s.newRequestsCount());
  const handleLogout = useSignOut();
  const router = useRouter();

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    router.push(q ? `/dashboard/marketplace?q=${encodeURIComponent(q)}` : "/dashboard/marketplace");
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-border bg-background/90 backdrop-blur-md px-4 lg:px-6">
      {/* Search */}
      <form className="flex-1 max-w-sm" role="search" onSubmit={handleSearch}>
        <label htmlFor="dashboard-search" className="sr-only">
          Search the marketplace
        </label>
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-subtle pointer-events-none"
          />
          <input
            id="dashboard-search"
            name="q"
            type="search"
            placeholder="Search works and artists…"
            className="w-full rounded-xl border border-border bg-surface py-2 pl-9 pr-4 text-sm text-foreground placeholder-foreground-subtle outline-none transition focus:border-accent"
          />
        </div>
      </form>

      <div className="ml-auto flex items-center gap-3">
        {/* Upload CTA */}
        <Link
          href="/dashboard/portfolio/new"
          className="hidden sm:flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
        >
          <Upload size={15} />
          Upload work
        </Link>

        {/* Notifications */}
        <Link
          href="/dashboard/notifications"
          className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-foreground-muted transition-colors hover:bg-surface-raised hover:text-foreground"
          aria-label="Notifications"
        >
          <Bell size={17} />
          {hasMounted && unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-accent px-1 font-heading text-[10px] font-extrabold text-white">
              {unreadCount}
            </span>
          )}
        </Link>

        {/* Avatar — on mobile this is the menu for everything not on the bottom nav; on desktop the sidebar already covers that, so it's just an avatar */}
        <div className="relative lg:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Account menu"
                className="relative flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-accent/20 text-xs font-bold text-accent transition-colors hover:bg-accent/30"
                title={artistName}
              >
                {avatarUrl ? (
                  <Avatar name={artistName} url={avatarUrl} sizes="36px" className="h-9 w-9 rounded-xl" />
                ) : (
                  artistInitials
                )}
                {hasMounted && newCommissionsCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-accent px-1 font-heading text-[10px] font-extrabold text-white">
                    {newCommissionsCount}
                  </span>
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {moreLinks.map(({ label, href, icon: Icon }) => (
                <DropdownMenuItem key={href} asChild>
                  <Link href={href}>
                    <Icon size={15} />
                    {label}
                    {label === "Commissions" && newCommissionsCount > 0 && (
                      <span className="ml-auto flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1.5 font-heading text-[10px] font-extrabold text-white">
                        {newCommissionsCount}
                      </span>
                    )}
                  </Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onClick={handleLogout}>
                <LogOut size={15} />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div
          className="hidden h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-accent/20 text-xs font-bold text-accent lg:flex"
          title={artistName}
        >
          {artistInitials}
        </div>
      </div>
    </header>
  );
}
