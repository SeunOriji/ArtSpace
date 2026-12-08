"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Heart, MessageCircle, Palette, Share2, UserPlus } from "lucide-react";
import { Avatar } from "@/components/profile/avatar";
import { cn } from "@/lib/utils";
import {
  useNotificationsStore,
  type Notification,
  type NotificationCategory,
} from "@/store/notifications.store";

const filters: { key: "all" | NotificationCategory; label: string }[] = [
  { key: "all", label: "All" },
  { key: "likes", label: "Likes" },
  { key: "comments", label: "Comments" },
  { key: "sales", label: "Orders" },
  { key: "commissions", label: "Commissions" },
];

const typeBadge: Record<Notification["type"], { icon: typeof Heart; className: string }> = {
  sale: { icon: Check, className: "bg-emerald-500 text-background" },
  comment: { icon: MessageCircle, className: "bg-blue-500 text-white" },
  tag: { icon: Palette, className: "bg-gold text-background" },
  like: { icon: Heart, className: "bg-rose-500 text-white" },
  share: { icon: Share2, className: "bg-teal-500 text-white" },
  follow: { icon: UserPlus, className: "bg-accent text-white" },
};

function NotificationRow({ notification }: { notification: Notification }) {
  const markRead = useNotificationsStore((s) => s.markRead);
  const badge = typeBadge[notification.type];
  const Icon = badge.icon;

  return (
    <Link
      href={notification.href}
      onClick={() => markRead(notification.id)}
      className={cn(
        "flex w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-colors",
        notification.read
          ? "border-border-subtle bg-surface hover:bg-surface-raised"
          : "border-accent bg-surface-raised"
      )}
    >
      <span className="relative flex-shrink-0">
        <Avatar
          name={notification.actorName}
          url={notification.actorAvatar}
          sizes="44px"
          className="h-11 w-11 rounded-full bg-surface-overlay font-heading text-sm font-bold text-gold"
        />
        <span
          className={cn(
            "absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-surface",
            badge.className
          )}
        >
          <Icon size={11} />
        </span>
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-sm leading-relaxed text-foreground-muted">
          {notification.parts.map((part, i) => (
            <span key={i} className={part.bold ? "font-bold text-foreground" : undefined}>
              {part.text}
            </span>
          ))}
        </p>
        <p className="mt-1 text-xs font-medium text-foreground-subtle">{notification.timeLabel}</p>
      </div>

      {notification.thumbnail && (
        <span className="relative h-11 w-11 flex-shrink-0 overflow-hidden rounded-xl border border-border bg-gradient-to-br from-surface-overlay to-surface-raised">
          {notification.image && <Image src={notification.image} alt="" fill sizes="44px" className="object-cover" />}
        </span>
      )}
    </Link>
  );
}

export function NotificationsList() {
  const loaded = useNotificationsStore((s) => s.loaded);
  const notifications = useNotificationsStore((s) => s.notifications);
  const markAllRead = useNotificationsStore((s) => s.markAllRead);
  const unreadCount = useNotificationsStore((s) => s.unreadCount());
  const [activeFilter, setActiveFilter] = useState<"all" | NotificationCategory>("all");

  const filtered =
    activeFilter === "all" ? notifications : notifications.filter((n) => n.category === activeFilter);
  const newOnes = filtered.filter((n) => n.group === "new");
  const earlierOnes = filtered.filter((n) => n.group === "earlier");

  return (
    <div className="mx-auto max-w-[720px]">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-heading text-2xl font-extrabold text-foreground sm:text-3xl">Notifications</h1>
            {unreadCount > 0 && (
              <span className="flex h-6 min-w-[24px] items-center justify-center rounded-full bg-accent px-2 font-heading text-xs font-extrabold text-white">
                {unreadCount}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm text-foreground-muted">
            Likes, comments, orders and commissions, as they happen.
          </p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          disabled={unreadCount === 0}
          className="flex-shrink-0 text-sm font-semibold text-gold transition-colors hover:text-gold-hover disabled:cursor-not-allowed disabled:text-foreground-subtle"
        >
          Mark all read
        </button>
      </div>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setActiveFilter(f.key)}
            className={cn(
              "flex-shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
              activeFilter === f.key
                ? "bg-accent text-white"
                : "border border-border-subtle bg-surface text-foreground-muted hover:text-foreground"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {newOnes.length > 0 && (
        <div className="mt-7">
          <p className="mb-2.5 px-1 text-xs font-bold uppercase tracking-wide text-foreground-subtle">New</p>
          <div className="flex flex-col gap-2">
            {newOnes.map((n) => (
              <NotificationRow key={n.id} notification={n} />
            ))}
          </div>
        </div>
      )}

      {earlierOnes.length > 0 && (
        <div className="mt-7">
          <p className="mb-2.5 px-1 text-xs font-bold uppercase tracking-wide text-foreground-subtle">Earlier</p>
          <div className="flex flex-col gap-2">
            {earlierOnes.map((n) => (
              <NotificationRow key={n.id} notification={n} />
            ))}
          </div>
        </div>
      )}

      {!loaded ? (
        <p className="mt-12 text-center text-sm text-foreground-subtle">Loading notifications…</p>
      ) : (
        filtered.length === 0 && (
          <p className="mt-12 text-center text-sm text-foreground-subtle">
            {notifications.length === 0
              ? "Nothing yet. Likes, comments, orders and commission requests show up here."
              : "Nothing in this category yet."}
          </p>
        )
      )}
    </div>
  );
}
