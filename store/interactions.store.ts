import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createId } from "@/lib/utils";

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
    (set) => ({
      ...emptyInteractions,
      toggleLike: (workId) =>
        set((s) => ({ likedWorkIds: { ...s.likedWorkIds, [workId]: !s.likedWorkIds[workId] } })),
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
      reportWork: (workId) => set((s) => ({ reportedWorkIds: { ...s.reportedWorkIds, [workId]: true } })),
      toggleSave: (workId) =>
        set((s) => ({ savedWorkIds: { ...s.savedWorkIds, [workId]: !s.savedWorkIds[workId] } })),
      toggleDropReminder: (dropId) =>
        set((s) => ({ remindedDropIds: { ...s.remindedDropIds, [dropId]: !s.remindedDropIds[dropId] } })),
      reset: () => set(emptyInteractions),
    }),
    { name: "artspace-interactions", skipHydration: true }
  )
);
