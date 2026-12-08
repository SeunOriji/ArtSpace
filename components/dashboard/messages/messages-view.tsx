"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  ChevronLeft,
  ImageIcon,
  Search,
  SendHorizontal,
  SquarePen,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { collectorWorks } from "@/lib/collector-works";
import { cn, initialsFromName } from "@/lib/utils";
import { useQueryParamOnMount } from "@/hooks/use-query-param";
import { useMessagesStore, type MessagesStore, type Thread } from "@/store/messages.store";

function ThreadRow({
  thread,
  isActive,
  onSelect,
}: {
  thread: Thread;
  isActive: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-3 border-l-2 px-4 py-3 text-left transition-colors lg:px-5",
        isActive ? "border-accent bg-surface-raised" : "border-transparent hover:bg-surface-raised"
      )}
    >
      <span className="relative flex h-12 w-12 flex-none items-center justify-center rounded-full bg-surface-overlay font-heading text-sm font-bold text-gold">
        {thread.initials}
        <span
          className={cn(
            "absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-surface",
            thread.isOnline ? "bg-emerald-400" : "bg-foreground-subtle"
          )}
        />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p
            className={cn(
              "truncate text-sm text-foreground",
              thread.unreadCount > 0 ? "font-bold" : "font-semibold"
            )}
          >
            {thread.name}
          </p>
          <span className="flex-shrink-0 text-[11px] font-medium text-foreground-subtle">
            {thread.timeLabel}
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p
            className={cn(
              "truncate text-[13px]",
              thread.unreadCount > 0 ? "font-semibold text-foreground" : "text-foreground-muted"
            )}
          >
            {thread.preview}
          </p>
          {thread.unreadCount > 0 && (
            <span className="flex h-[18px] min-w-[18px] flex-shrink-0 items-center justify-center rounded-full bg-accent px-1.5 font-heading text-[10px] font-extrabold text-white">
              {thread.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

function ChatBubble({ message }: { message: Thread["messages"][number] }) {
  const isMine = message.from === "me";

  if (message.sharedArtwork) {
    return (
      <div className={cn("flex flex-col", isMine ? "items-end" : "items-start")}>
        <div
          className={cn(
            "max-w-[75%] rounded-2xl p-1.5",
            isMine ? "rounded-br-md bg-accent" : "rounded-bl-md bg-surface-raised"
          )}
        >
          <div className="flex items-center gap-3 rounded-xl bg-background p-2">
            <span className="flex h-12 w-12 flex-none items-center justify-center rounded-lg bg-surface-overlay">
              <ImageIcon size={18} className="text-foreground-subtle" />
            </span>
            <div className="min-w-0">
              <p className="font-heading text-sm font-bold text-foreground">
                {message.sharedArtwork.title}
              </p>
              <p className="text-xs text-foreground-subtle">{message.sharedArtwork.subtitle}</p>
            </div>
          </div>
        </div>
        {message.readLabel && (
          <span className="mt-1 text-[11px] font-medium text-foreground-subtle">{message.readLabel}</span>
        )}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col", isMine ? "items-end" : "items-start")}>
      <div className={cn("flex max-w-[75%] items-end gap-2", isMine ? "flex-row-reverse" : "flex-row")}>
        <div
          className={cn(
            "rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
            isMine
              ? "rounded-br-md bg-accent text-white"
              : "rounded-bl-md bg-surface-raised text-foreground"
          )}
        >
          {message.text}
        </div>
      </div>
      {message.readLabel && (
        <span className="mt-1 text-[11px] font-medium text-foreground-subtle">{message.readLabel}</span>
      )}
    </div>
  );
}

function ThreadPanel({
  thread,
  onBack,
  useStore,
}: {
  thread: Thread | undefined;
  onBack: () => void;
  useStore: MessagesStore;
}) {
  const sendMessage = useStore((s) => s.sendMessage);
  const [draft, setDraft] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !thread) return;
    sendMessage(thread.id, text);
    setDraft("");
  }

  if (!thread) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-foreground-subtle">
        Select a conversation to start messaging.
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header */}
      <header className="flex flex-none items-center justify-between gap-3 border-b border-border-subtle px-4 py-3.5 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to conversations"
            className="flex-shrink-0 text-foreground-muted transition-colors hover:text-foreground lg:hidden"
          >
            <ChevronLeft size={20} />
          </button>
          <span className="relative flex h-10 w-10 flex-none items-center justify-center rounded-full bg-surface-overlay font-heading text-sm font-bold text-gold">
            {thread.initials}
            <span
              className={cn(
                "absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-background",
                thread.isOnline ? "bg-emerald-400" : "bg-foreground-subtle"
              )}
            />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-foreground">{thread.name}</p>
            {thread.isOnline && <p className="text-xs font-medium text-emerald-400">Active now</p>}
          </div>
        </div>
      </header>

      {/* Messages */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-5 lg:px-6">
        {thread.messages.length === 0 ? (
          <p className="m-auto max-w-[280px] text-center text-sm text-foreground-subtle">
            This is the start of your conversation with {thread.name}. Say hello below.
          </p>
        ) : (
          <p className="text-center text-[11px] font-semibold text-foreground-subtle">Today</p>
        )}
        {thread.messages.map((message) => (
          <ChatBubble key={message.id} message={message} />
        ))}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-none items-center gap-3 border-t border-border-subtle px-4 py-3.5 lg:px-6"
      >
        <div className="flex flex-1 items-center rounded-full border border-border bg-surface px-4 py-2.5">
          <input
            value={draft}
            maxLength={2000}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message ${thread.name.split(" ")[0]}…`}
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-subtle"
          />
        </div>
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label="Send message"
          className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-accent text-white transition-colors hover:bg-accent-hover disabled:opacity-40"
        >
          <SendHorizontal size={17} />
        </button>
      </form>
    </div>
  );
}

/** Inbox UI shared by artists and collectors; `useStore` picks whose threads it shows. */
export function MessagesView({ useStore = useMessagesStore }: { useStore?: MessagesStore }) {
  const threads = useStore((s) => s.threads);
  const markThreadRead = useStore((s) => s.markThreadRead);

  const [selectedId, setSelectedId] = useState<string | null>(threads[0]?.id ?? null);
  const [query, setQuery] = useState("");

  const openThread = useStore((s) => s.openThread);
  const [composeOpen, setComposeOpen] = useState(false);

  // Links like ?with=Chidi%20Eze open that person's conversation, starting one if needed.
  // This runs before the app-wide rehydrate, so load the saved inbox first or the new thread would be overwritten.
  useQueryParamOnMount("with", async (name) => {
    await useStore.persist.rehydrate();
    handleSelect(useStore.getState().openThread(name.trim().slice(0, 80)));
  });

  function startConversation(name: string) {
    setComposeOpen(false);
    handleSelect(openThread(name));
  }

  const selectedThread = useMemo(
    () => threads.find((t) => t.id === selectedId),
    [threads, selectedId]
  );

  const filteredThreads = useMemo(() => {
    if (!query.trim()) return threads;
    const q = query.toLowerCase();
    return threads.filter((t) => t.name.toLowerCase().includes(q));
  }, [threads, query]);

  function handleSelect(id: string) {
    setSelectedId(id);
    markThreadRead(id);
  }

  return (
    <div className="flex h-full min-h-0">
      {/* Conversation list */}
      <div
        className={cn(
          "min-h-0 w-full flex-col border-r border-border-subtle lg:flex lg:w-[340px] lg:flex-none",
          selectedId ? "hidden lg:flex" : "flex"
        )}
      >
        <div className="flex-none px-4 py-4 lg:px-5">
          <div className="mb-3 flex items-center justify-between">
            <h1 className="font-heading text-2xl font-extrabold text-foreground">Messages</h1>
            <button
              type="button"
              aria-label="New message"
              onClick={() => setComposeOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-surface text-gold transition-colors hover:bg-surface-raised"
            >
              <SquarePen size={15} />
            </button>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5">
            <Search size={14} className="flex-shrink-0 text-foreground-subtle" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search messages"
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-subtle"
            />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {filteredThreads.length > 0 ? (
            filteredThreads.map((thread) => (
              <ThreadRow
                key={thread.id}
                thread={thread}
                isActive={thread.id === selectedId}
                onSelect={() => handleSelect(thread.id)}
              />
            ))
          ) : (
            <p className="px-5 py-10 text-center text-sm text-foreground-subtle">No conversations found.</p>
          )}
        </div>
      </div>

      {/* Active chat */}
      <div className={cn("min-h-0 w-full flex-col lg:flex", selectedId ? "flex" : "hidden lg:flex")}>
        <ThreadPanel thread={selectedThread} onBack={() => setSelectedId(null)} useStore={useStore} />
      </div>
      <NewMessageDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
        threadNames={threads.map((t) => t.name)}
        onPick={startConversation}
      />
    </div>
  );
}

/** Artists with work on ArtSpace, plus support, offered when starting a conversation. */
const contactNames = [...Array.from(new Set(collectorWorks.map((w) => w.artist))).sort(), "ArtSpace Support"];

function NewMessageDialog({
  open,
  onOpenChange,
  threadNames,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  threadNames: string[];
  onPick: (name: string) => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const people = Array.from(new Set([...threadNames, ...contactNames])).filter((n) => n.toLowerCase().includes(q));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setQuery("");
      }}
    >
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>New message</DialogTitle>
          <DialogDescription>Pick someone to message.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 sm:px-7">
          <div className="mb-3 flex items-center gap-2.5 rounded-xl border border-border bg-background px-3.5 py-2.5 focus-within:border-accent">
            <Search size={14} className="flex-shrink-0 text-foreground-subtle" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name"
              aria-label="Search by name"
              autoFocus
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-subtle"
            />
          </div>
          {people.length > 0 ? (
            <ul className="flex flex-col">
              {people.map((name) => (
                <li key={name}>
                  <button
                    type="button"
                    onClick={() => onPick(name)}
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-surface-raised"
                  >
                    <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-surface-overlay font-heading text-xs font-bold text-gold">
                      {initialsFromName(name)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">{name}</span>
                    {threadNames.includes(name) && (
                      <span className="flex-shrink-0 text-xs text-foreground-subtle">Existing chat</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-foreground-subtle">No one by that name.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
