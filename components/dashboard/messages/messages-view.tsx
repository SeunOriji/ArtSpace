"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ChevronLeft, Flag, ImageIcon, Search, SendHorizontal, SquarePen } from "lucide-react";
import { ReportButton } from "@/components/report/report-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar } from "@/components/profile/avatar";
import { searchPeople, type Person } from "@/app/actions/messages";
import { cn } from "@/lib/utils";
import { useQueryParamOnMount } from "@/hooks/use-query-param";
import { useMessagesStore, type ChatMessage, type Thread } from "@/store/messages.store";

const avatarClass = "rounded-full bg-surface-overlay font-heading text-sm font-bold text-gold";

function ThreadRow({ thread, isActive, onSelect }: { thread: Thread; isActive: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-3 border-l-2 px-4 py-3 text-left transition-colors lg:px-5",
        isActive ? "border-accent bg-surface-raised" : "border-transparent hover:bg-surface-raised"
      )}
    >
      <Avatar name={thread.name} url={thread.avatarUrl} sizes="48px" className={cn("h-12 w-12", avatarClass)} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className={cn("truncate text-sm text-foreground", thread.unreadCount > 0 ? "font-bold" : "font-semibold")}>
            {thread.name}
          </p>
          <span className="flex-shrink-0 text-[11px] font-medium text-foreground-subtle">{thread.timeLabel}</span>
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

function ChatBubble({ message }: { message: ChatMessage }) {
  const isMine = message.from === "me";
  const work = message.sharedArtwork;

  return (
    <div className={cn("flex flex-col", isMine ? "items-end" : "items-start", message.pending && "opacity-60")}>
      {work && (
        <div className={cn("max-w-[75%] rounded-2xl p-1.5", isMine ? "rounded-br-md bg-accent" : "rounded-bl-md bg-surface-raised")}>
          <Link href={work.id ? `/works/${work.id}` : "#"} className="flex items-center gap-3 rounded-xl bg-background p-2">
            <span className="relative flex h-12 w-12 flex-none items-center justify-center overflow-hidden rounded-lg bg-surface-overlay">
              {work.imageUrl ? (
                <Image src={work.imageUrl} alt="" fill sizes="48px" className="object-cover" />
              ) : (
                <ImageIcon size={18} className="text-foreground-subtle" />
              )}
            </span>
            <div className="min-w-0">
              <p className="font-heading text-sm font-bold text-foreground">{work.title}</p>
              <p className="text-xs text-foreground-subtle">{work.subtitle}</p>
            </div>
          </Link>
        </div>
      )}
      {message.text && (
        <div
          className={cn(
            "max-w-[75%] whitespace-pre-line break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
            work && "mt-1",
            isMine ? "rounded-br-md bg-accent text-white" : "rounded-bl-md bg-surface-raised text-foreground"
          )}
        >
          {message.text}
        </div>
      )}
      <span className="mt-1 flex items-center gap-2 text-[11px] font-medium text-foreground-subtle">
        {message.pending ? "Sending…" : message.timeLabel}
        {!isMine && !message.pending && /^[0-9a-f-]{36}$/i.test(message.id) && (
          <ReportButton
            kind="message"
            targetId={message.id}
            className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-foreground-subtle transition-colors hover:text-red-400"
          >
            <Flag size={11} aria-hidden />
            Report
          </ReportButton>
        )}
      </span>
    </div>
  );
}

function ThreadPanel({ thread, onBack }: { thread: Thread | undefined; onBack: () => void }) {
  const sendMessage = useMessagesStore((s) => s.sendMessage);
  const loadMessages = useMessagesStore((s) => s.loadMessages);
  const markThreadRead = useMessagesStore((s) => s.markThreadRead);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const threadId = thread?.id;

  // Load the conversation, then check for replies every few seconds while it's open.
  useEffect(() => {
    if (!threadId) return;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      loadMessages(threadId).then(() => markThreadRead(threadId), () => {});
    };
    load();
    const timer = window.setInterval(load, 8_000);
    return () => window.clearInterval(timer);
  }, [threadId, loadMessages, markThreadRead]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !thread) return;
    setDraft("");
    setError(null);
    const problem = await sendMessage(thread.id, text);
    if (problem) {
      setError(problem);
      setDraft(text);
    }
  }

  if (!thread) {
    return (
      <div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-foreground-subtle">
        Select a conversation, or start a new one with the pen button.
      </div>
    );
  }

  const messages = thread.messages;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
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
          <Avatar name={thread.name} url={thread.avatarUrl} sizes="40px" className={cn("h-10 w-10", avatarClass)} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-foreground">{thread.name}</p>
            <Link href={`/u/${thread.username}`} className="text-xs font-medium text-foreground-subtle hover:text-foreground">
              @{thread.username}
            </Link>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-5 lg:px-6">
        {messages === undefined ? (
          <p className="m-auto text-sm text-foreground-subtle">Loading messages…</p>
        ) : messages.length === 0 ? (
          <p className="m-auto max-w-[280px] text-center text-sm text-foreground-subtle">
            This is the start of your conversation with {thread.name}. Say hello below.
          </p>
        ) : (
          messages.map((message) => <ChatBubble key={message.id} message={message} />)
        )}
      </div>

      {error && (
        <p role="alert" className="px-4 pt-2 text-xs text-red-400 lg:px-6">
          {error}
        </p>
      )}
      <form onSubmit={handleSubmit} className="flex flex-none items-center gap-3 border-t border-border-subtle px-4 py-3.5 lg:px-6">
        <div className="flex flex-1 items-center rounded-full border border-border bg-surface px-4 py-2.5">
          <input
            value={draft}
            maxLength={2000}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message ${thread.name.split(" ")[0]}…`}
            aria-label={`Message ${thread.name}`}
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

/** The signed-in person's inbox, shared by artists and collectors. */
export function MessagesView() {
  const threads = useMessagesStore((s) => s.threads);
  const loaded = useMessagesStore((s) => s.loaded);
  const openThread = useMessagesStore((s) => s.openThread);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function startConversation(username: string) {
    setComposeOpen(false);
    setNotice(null);
    const result = await openThread(username);
    if ("id" in result) setSelectedId(result.id);
    else setNotice(result.error);
  }

  // Links like ?with=amara open that person's conversation, starting one if needed.
  useQueryParamOnMount("with", (username) => {
    void startConversation(username.trim().slice(0, 40));
  });

  const selectedThread = useMemo(() => threads.find((t) => t.id === selectedId), [threads, selectedId]);

  const filteredThreads = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((t) => t.name.toLowerCase().includes(q) || t.username.includes(q));
  }, [threads, query]);

  return (
    <div className="flex h-full min-h-0">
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
              placeholder="Search conversations"
              aria-label="Search conversations"
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-subtle"
            />
          </div>
          {notice && (
            <p role="alert" className="mt-3 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs text-foreground-muted">
              {notice}
            </p>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {!loaded ? (
            <p className="px-5 py-10 text-center text-sm text-foreground-subtle">Loading conversations…</p>
          ) : filteredThreads.length > 0 ? (
            filteredThreads.map((thread) => (
              <ThreadRow
                key={thread.id}
                thread={thread}
                isActive={thread.id === selectedId}
                onSelect={() => setSelectedId(thread.id)}
              />
            ))
          ) : threads.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-semibold text-foreground">No conversations yet</p>
              <p className="mt-1 text-xs text-foreground-subtle">
                Message an artist about a work or a commission, and the conversation shows up here.
              </p>
              <button
                type="button"
                onClick={() => setComposeOpen(true)}
                className="mt-4 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
              >
                Start a conversation
              </button>
            </div>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-foreground-subtle">No conversations found.</p>
          )}
        </div>
      </div>

      <div className={cn("min-h-0 w-full flex-col lg:flex", selectedId ? "flex" : "hidden lg:flex")}>
        <ThreadPanel thread={selectedThread} onBack={() => setSelectedId(null)} />
      </div>
      <NewMessageDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
        existing={threads.map((t) => t.username)}
        onPick={startConversation}
      />
    </div>
  );
}

function NewMessageDialog({
  open,
  onOpenChange,
  existing,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existing: string[];
  onPick: (username: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<Person[] | null>(null);

  // Search as the person types, a moment after they stop.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchPeople(query).then(
        (found) => !cancelled && setPeople(found),
        () => !cancelled && setPeople([])
      );
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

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
          <DialogDescription>Find someone by name or username.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 sm:px-7">
          <div className="mb-3 flex items-center gap-2.5 rounded-xl border border-border bg-background px-3.5 py-2.5 focus-within:border-accent">
            <Search size={14} className="flex-shrink-0 text-foreground-subtle" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or @username"
              aria-label="Search by name or username"
              autoFocus
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-subtle"
            />
          </div>
          {people === null ? (
            <p className="py-8 text-center text-sm text-foreground-subtle">Searching…</p>
          ) : people.length > 0 ? (
            <ul className="flex flex-col">
              {people.map((p) => (
                <li key={p.userId}>
                  <button
                    type="button"
                    onClick={() => onPick(p.username)}
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-surface-raised"
                  >
                    <Avatar name={p.name} url={p.avatarUrl} sizes="36px" className={cn("h-9 w-9 text-xs", avatarClass)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-foreground">{p.name}</span>
                      <span className="block truncate text-xs text-foreground-subtle">
                        @{p.username}, {p.role}
                      </span>
                    </span>
                    {existing.includes(p.username) && (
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
