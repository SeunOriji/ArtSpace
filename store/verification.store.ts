import { create } from "zustand";
import { getMyVerification, submitVerification, type VerificationState } from "@/app/actions/account";

export type VerificationItem = "identity" | "studio";
export type VerificationStatus = VerificationState;

export interface UploadedDocument {
  name: string;
  path: string;
}

interface VerificationStoreState {
  status: VerificationStatus;
  submittedAt: string | null;
  note: string;
  loaded: boolean;
  /** Documents uploaded on this visit, waiting to be submitted. */
  documents: Partial<Record<VerificationItem, UploadedDocument>>;
  craftWorkId: string | null;
  load: () => Promise<void>;
  /** Resolves to an error to show, or null. */
  upload: (item: VerificationItem, file: Blob, name: string) => Promise<string | null>;
  remove: (item: VerificationItem) => void;
  setCraftWork: (id: string | null) => void;
  submitForReview: () => Promise<string | null>;
  reset: () => void;
}

export const useVerificationStore = create<VerificationStoreState>()((set, get) => ({
  status: "not-started",
  submittedAt: null,
  note: "",
  loaded: false,
  documents: {},
  craftWorkId: null,

  load: async () => {
    const v = await getMyVerification();
    set({ status: v.status, submittedAt: v.submittedAt, note: v.note, craftWorkId: get().craftWorkId ?? v.craftWorkId, loaded: true });
  },

  upload: async (item, file, name) => {
    const form = new FormData();
    form.append("item", item);
    form.append("file", file, name);
    try {
      const res = await fetch("/api/verification/upload", { method: "POST", body: form });
      const data = (await res.json().catch(() => ({}))) as { pathname?: string; error?: string };
      if (!res.ok || !data.pathname) return data.error ?? "Couldn't upload the file. Try again.";
      set((s) => ({ documents: { ...s.documents, [item]: { name, path: data.pathname! } } }));
      return null;
    } catch {
      return "Couldn't upload the file. Check your connection.";
    }
  },

  remove: (item) =>
    set((s) => {
      const documents = { ...s.documents };
      delete documents[item];
      return { documents };
    }),

  setCraftWork: (craftWorkId) => set({ craftWorkId }),

  submitForReview: async () => {
    const { documents, craftWorkId } = get();
    if (!documents.identity || !documents.studio || !craftWorkId) return "Add all three items first.";
    try {
      const result = await submitVerification({
        identityPath: documents.identity.path,
        studioPath: documents.studio.path,
        craftWorkId,
      });
      if (!result.ok) return result.error;
      set({ documents: {} });
      await get().load();
      return null;
    } catch {
      return "Couldn't submit. Check your connection.";
    }
  },

  reset: () => set({ status: "not-started", submittedAt: null, note: "", loaded: false, documents: {}, craftWorkId: null }),
}));
