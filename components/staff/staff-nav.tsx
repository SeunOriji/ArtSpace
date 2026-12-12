"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BadgeCheck, Flag, LayoutDashboard, Scale, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  isOwner: boolean;
  counts: { reports: number; overdue: number; verification: number; appeals: number };
}

export function StaffNav({ isOwner, counts }: Props) {
  const pathname = usePathname();
  const items = [
    { label: "Overview", href: "/staff", icon: LayoutDashboard, badge: 0, alert: false },
    { label: "Reports", href: "/staff/reports", icon: Flag, badge: counts.reports, alert: counts.overdue > 0 },
    { label: "Appeals", href: "/staff/appeals", icon: Scale, badge: counts.appeals, alert: false },
    { label: "Verification", href: "/staff/verification", icon: BadgeCheck, badge: counts.verification, alert: false },
    ...(isOwner ? [{ label: "Team", href: "/staff/team", icon: Users, badge: 0, alert: false }] : []),
  ];

  return (
    <nav aria-label="Staff" className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {items.map(({ label, href, icon: Icon, badge, alert }) => {
        const active = href === "/staff" ? pathname === "/staff" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              active ? "bg-accent/10 text-accent" : "text-foreground-muted hover:bg-surface-raised hover:text-foreground"
            )}
          >
            <Icon size={18} strokeWidth={active ? 2 : 1.75} />
            {label}
            {badge > 0 && (
              <span
                className={cn(
                  "ml-auto flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 font-heading text-[10px] font-extrabold",
                  alert ? "bg-red-500 text-white" : "bg-accent text-background"
                )}
                title={alert ? "Some are past their deadline" : undefined}
              >
                {badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
