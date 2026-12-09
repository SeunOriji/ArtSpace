"use client";

import Link from "next/link";
import { Banknote, Heart, MessageCircle, Palette } from "lucide-react";
import { useNotificationsStore, type NotificationType } from "@/store/notifications.store";

const ICONS: Partial<Record<NotificationType, { icon: typeof Heart; color: string; bg: string }>> = {
  like: { icon: Heart, color: "text-rose-400", bg: "bg-rose-400/10" },
  comment: { icon: MessageCircle, color: "text-blue-400", bg: "bg-blue-400/10" },
  sale: { icon: Banknote, color: "text-gold", bg: "bg-gold/10" },
};
const FALLBACK = { icon: Palette, color: "text-accent", bg: "bg-accent/10" };

export function ActivityFeed() {
  const items = useNotificationsStore((s) => s.notifications).slice(0, 4);
  const loaded = useNotificationsStore((s) => s.loaded);

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground">Recent activity</h3>
        {items.length > 0 && (
          <Link href="/dashboard/notifications" className="text-xs font-medium text-accent hover:underline">
            See all
          </Link>
        )}
      </div>

      {!loaded ? (
        <p className="text-sm text-foreground-subtle">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-sm leading-relaxed text-foreground-muted">
          Likes, comments, orders and commission requests on your work will show up here.
        </p>
      ) : (
        <ul className="space-y-4">
          {items.map((n) => {
            const { icon: Icon, color, bg } = ICONS[n.type] ?? FALLBACK;
            return (
              <li key={n.id}>
                <Link href={n.href} className="group flex items-start gap-3">
                  <span className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl ${bg}`}>
                    <Icon size={14} className={color} />
                  </span>
                  <p className="min-w-0 flex-1 text-sm leading-snug text-foreground-muted group-hover:text-foreground">
                    {n.parts.map((p, i) =>
                      p.bold ? (
                        <span key={i} className="font-semibold text-foreground">
                          {p.text}
                        </span>
                      ) : (
                        <span key={i}>{p.text}</span>
                      )
                    )}
                  </p>
                  <span className="flex-shrink-0 whitespace-nowrap text-[11px] text-foreground-subtle">{n.timeLabel}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
