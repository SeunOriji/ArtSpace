import { create } from "zustand";
import { initialsFromName } from "@/lib/utils";
import {
  getMessages,
  listThreads,
  markRead,
  openConversation,
  sendMessage as sendOnServer,
  type Message,
  type ThreadSummary,
} from "@/app/actions/messages";

export interface SharedArtwork {
  id?: string;
  title: string;
  subtitle: string;
  imageUrl?: string;
}

export interface ChatMessage {
  id: string;
  from: "me" | "them";
  text?: string;
  sharedArtwork?: SharedArtwork;
  timeLabel: string;
  createdAt: string;
  /** True while a message is on its way to the server. */
  pending?: boolean;
}

export interface Thread {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  initials: string;
  timeLabel: string;
  lastMessageAt: string;
  preview: string;
  previewIsMine: boolean;
  unreadCount: number;
  /** Loaded when the conversation is opened. */
  messages?: ChatMessage[];
}

/** "3:40 PM" today, "Yesterday", a weekday this week, or a date. */
export function messageTime(iso: string, now = new Date()) {
  const d = new Date(iso);
  const days = Math.floor((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (days <= 0) return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (days === 1) return "Yesterday";
  if (days < 7) return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function toThread(t: ThreadSummary, messages?: ChatMessage[]): Thread {
  return {
    id: t.id,
    name: t.person.name,
    username: t.person.username,
    avatarUrl: t.person.avatarUrl,
    initials: initialsFromName(t.person.name),
    timeLabel: t.lastMessage ? messageTime(t.lastMessageAt) : "",
    lastMessageAt: t.lastMessageAt,
    preview: t.lastMessage ? (t.lastMessageIsMine ? `You: ${t.lastMessage}` : t.lastMessage) : "No messages yet",
    previewIsMine: t.lastMessageIsMine,
    unreadCount: t.unreadCount,
    messages,
  };
}

function toChat(m: Message): ChatMessage {
  return {
    id: m.id,
    from: m.mine ? "me" : "them",
    text: m.body || undefined,
    sharedArtwork: m.sharedWork
      ? { id: m.sharedWork.id, title: m.sharedWork.title, subtitle: m.sharedWork.artistName, imageUrl: m.sharedWork.imageUrl }
      : undefined,
    timeLabel: messageTime(m.createdAt),
    createdAt: m.createdAt,
  };
}

interface MessagesState {
  threads: Thread[];
  loaded: boolean;
  /** Reloads the conversation list, keeping messages already loaded. */
  refresh: () => Promise<void>;
  loadMessages: (threadId: string) => Promise<void>;
  /** Sends a message; resolves to an error to show, or null. */
  sendMessage: (threadId: string, text: string) => Promise<string | null>;
  markThreadRead: (threadId: string) => void;
  /** Finds or starts a conversation by username; resolves to its id, or an error. */
  openThread: (username: string) => Promise<{ id: string } | { error: string }>;
  totalUnreadCount: () => number;
  reset: () => void;
}

export const useMessagesStore = create<MessagesState>()((set, get) => ({
  threads: [],
  loaded: false,

  refresh: async () => {
    const list = await listThreads();
    const current = new Map(get().threads.map((t) => [t.id, t]));
    set({ threads: list.map((t) => toThread(t, current.get(t.id)?.messages)), loaded: true });
  },

  loadMessages: async (threadId) => {
    const messages = (await getMessages(threadId)).map(toChat);
    set((s) => ({ threads: s.threads.map((t) => (t.id === threadId ? { ...t, messages } : t)) }));
  },

  sendMessage: async (threadId, text) => {
    const tempId = `pending-${Date.now()}`;
    const now = new Date().toISOString();
    const optimistic: ChatMessage = { id: tempId, from: "me", text, timeLabel: messageTime(now), createdAt: now, pending: true };
    const update = (fn: (t: Thread) => Thread) =>
      set((s) => ({ threads: s.threads.map((t) => (t.id === threadId ? fn(t) : t)) }));
    update((t) => ({ ...t, messages: [...(t.messages ?? []), optimistic] }));

    const result = await sendOnServer(threadId, text).catch(() => ({ ok: false as const, error: "Couldn't send. Check your connection." }));
    if (!result.ok) {
      update((t) => ({ ...t, messages: (t.messages ?? []).filter((m) => m.id !== tempId) }));
      return result.error;
    }
    const sent = toChat(result.message);
    update((t) => ({
      ...t,
      messages: (t.messages ?? []).map((m) => (m.id === tempId ? sent : m)),
      preview: `You: ${text}`,
      previewIsMine: true,
      timeLabel: sent.timeLabel,
      lastMessageAt: sent.createdAt,
    }));
    // Most recent conversation first.
    set((s) => ({ threads: [...s.threads].sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt)) }));
    return null;
  },

  markThreadRead: (threadId) => {
    const thread = get().threads.find((t) => t.id === threadId);
    if (!thread) return;
    set((s) => ({ threads: s.threads.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t)) }));
    void markRead(threadId).catch(() => {});
  },

  openThread: async (username) => {
    const result = await openConversation(username).catch(() => ({ ok: false as const, error: "Couldn't open that conversation." }));
    if (!result.ok) return { error: result.error };
    const thread = toThread(result.thread);
    set((s) => (s.threads.some((t) => t.id === thread.id) ? s : { threads: [thread, ...s.threads] }));
    return { id: thread.id };
  },

  totalUnreadCount: () => get().threads.reduce((sum, t) => sum + t.unreadCount, 0),
  reset: () => set({ threads: [], loaded: false }),
}));

export type MessagesStore = typeof useMessagesStore;
