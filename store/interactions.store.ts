import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createId } from "@/lib/utils";
import { getMyInteractions, reportWork as reportOnServer, setLike, setSave } from "@/app/actions/interactions";

// Real works from the database have uuid ids; the sample works don't, and stay in this browser only.
export const isRealWork = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

export interface WorkComment {
  id: string;
  author: string;
  authorInitials: string;
  text: string;
  timeLabel: string;
}

interface InteractionsState {
  likedWorkIds: Record<string, boolean>;
  commentsByWork: Record<string, WorkComment[]>;
  reportedWorkIds: Record<string, boolean>;
  savedWorkIds: Record<string, boolean>;
  remindedDropIds: Record<string, boolean>;
  toggleLike: (workId: string) => void;
  addComment: (workId: string, text: string) => void;
  reportWork: (workId: string) => void;
  toggleSave: (workId: string) => void;
  toggleDropReminder: (dropId: string) => void;
  reset: () => void;
  /** Loads the signed-in person's likes and saves on real works. */
  syncFromServer: () => Promise<void>;
}

const emptyInteractions = {
  likedWorkIds: {},
  commentsByWork: {},
  reportedWorkIds: {},
  savedWorkIds: {},
  remindedDropIds: {},
};

export const useInteractionsStore = create<InteractionsState>()(
  persist(
    (set, get) => ({
      ...emptyInteractions,
      toggleLike: (workId) => {
        const next = !get().likedWorkIds[workId];
        set((s) => ({ likedWorkIds: { ...s.likedWorkIds, [workId]: next } }));
        if (isRealWork(workId)) {
          setLike(workId, next).then((r) => {
            if (!r.ok) set((s) => ({ likedWorkIds: { ...s.likedWorkIds, [workId]: !next } }));
          }, () => set((s) => ({ likedWorkIds: { ...s.likedWorkIds, [workId]: !next } })));
        }
      },
      addComment: (workId, text) =>
        set((s) => {
          const comment: WorkComment = {
            id: createId(),
            author: "You",
            authorInitials: "Y",
            text,
            timeLabel: "Just now",
          };
          return {
            commentsByWork: {
              ...s.commentsByWork,
              [workId]: [...(s.commentsByWork[workId] ?? []), comment],
            },
          };
        }),
      reportWork: (workId) => {
        set((s) => ({ reportedWorkIds: { ...s.reportedWorkIds, [workId]: true } }));
        if (isRealWork(workId)) void reportOnServer(workId).catch(() => {});
      },
      toggleSave: (workId) => {
        const next = !get().savedWorkIds[workId];
        set((s) => ({ savedWorkIds: { ...s.savedWorkIds, [workId]: next } }));
        if (isRealWork(workId)) {
          setSave(workId, next).then((r) => {
            if (!r.ok) set((s) => ({ savedWorkIds: { ...s.savedWorkIds, [workId]: !next } }));
          }, () => set((s) => ({ savedWorkIds: { ...s.savedWorkIds, [workId]: !next } })));
        }
      },
      toggleDropReminder: (dropId) =>
        set((s) => ({ remindedDropIds: { ...s.remindedDropIds, [dropId]: !s.remindedDropIds[dropId] } })),
      reset: () => set(emptyInteractions),
      syncFromServer: async () => {
        const { liked, saved } = await getMyInteractions();
        // Drop any real-work flags kept in this browser and use the server's instead.
        const keepSamples = (m: Record<string, boolean>) =>
          Object.fromEntries(Object.entries(m).filter(([id]) => !isRealWork(id)));
        set((s) => ({
          likedWorkIds: { ...keepSamples(s.likedWorkIds), ...Object.fromEntries(liked.map((id) => [id, true])) },
          savedWorkIds: { ...keepSamples(s.savedWorkIds), ...Object.fromEntries(saved.map((id) => [id, true])) },
        }));
      },
    }),
    { name: "artspace-interactions", skipHydration: true }
  )
);
