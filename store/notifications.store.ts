import { create } from "zustand";
import { getActivity, markNotificationsRead, type Activity } from "@/app/actions/account";

export type NotificationType = "sale" | "comment" | "tag" | "like" | "share" | "follow";
export type NotificationCategory = "likes" | "comments" | "sales" | "commissions";

export interface NotificationPart {
  text: string;
  bold?: boolean;
}

export interface Notification {
  id: string;
  type: NotificationType;
  category?: NotificationCategory;
  actorName: string;
  actorAvatar: string | null;
  actorInitials: string;
  parts: NotificationPart[];
  timeLabel: string;
  createdAt: string;
  group: "new" | "earlier";
  thumbnail?: boolean;
  image?: string;
  href: string;
  read: boolean;
}

const KIND: Record<Activity["kind"], { type: NotificationType; category: NotificationCategory }> = {
  like: { type: "like", category: "likes" },
  comment: { type: "comment", category: "comments" },
  sale: { type: "sale", category: "sales" },
  order: { type: "sale", category: "sales" },
  commission: { type: "tag", category: "commissions" },
  quote: { type: "tag", category: "commissions" },
};

const NEW_FOR_MS = 3 * 24 * 60 * 60 * 1000;

function timeLabel(iso: string, now = Date.now()) {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

interface NotificationsState {
  notifications: Notification[];
  loaded: boolean;
  load: () => Promise<void>;
  markAllRead: () => void;
  /** Marks one as read in this browser; "Mark all as read" saves it to the account. */
  markRead: (id: string) => void;
  unreadCount: () => number;
  reset: () => void;
}

export const useNotificationsStore = create<NotificationsState>()((set, get) => ({
  notifications: [],
  loaded: false,

  load: async () => {
    const { items, readAt } = await getActivity();
    const now = Date.now();
    const readLocally = new Set(get().notifications.filter((n) => n.read).map((n) => n.id));
    set({
      loaded: true,
      notifications: items.map((a) => ({
        id: a.id,
        ...KIND[a.kind],
        actorName: a.actorName,
        actorAvatar: a.actorAvatar,
        actorInitials: initials(a.actorName),
        parts: a.parts,
        timeLabel: timeLabel(a.createdAt, now),
        createdAt: a.createdAt,
        group: now - new Date(a.createdAt).getTime() < NEW_FOR_MS ? "new" : "earlier",
        thumbnail: Boolean(a.image),
        image: a.image ?? undefined,
        href: a.href,
        read: readLocally.has(a.id) || (readAt !== null && a.createdAt <= readAt),
      })),
    });
  },

  markAllRead: () => {
    set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) }));
    void markNotificationsRead().catch(() => {});
  },

  markRead: (id) =>
    set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),

  unreadCount: () => get().notifications.filter((n) => !n.read).length,
  reset: () => set({ notifications: [], loaded: false }),
}));
