import { create } from "zustand";
import { persist } from "zustand/middleware";

export type VerificationItem = "identity" | "studio" | "craft";
export type VerificationStatus = "not-started" | "in-review" | "verified";

interface VerificationState {
  /** File name submitted for each item; the file itself stays on the device until there's a backend. */
  submitted: Partial<Record<VerificationItem, string>>;
  status: VerificationStatus;
  submittedAt: string | null;
  attach: (item: VerificationItem, fileName: string) => void;
  remove: (item: VerificationItem) => void;
  submitForReview: () => void;
}

export const useVerificationStore = create<VerificationState>()(
  persist(
    (set, get) => ({
      submitted: {},
      status: "not-started",
      submittedAt: null,
      attach: (item, fileName) => set((s) => ({ submitted: { ...s.submitted, [item]: fileName } })),
      remove: (item) =>
        set((s) => {
          const next = { ...s.submitted };
          delete next[item];
          return { submitted: next };
        }),
      submitForReview: () => {
        const { submitted } = get();
        if (!submitted.identity || !submitted.studio || !submitted.craft) return;
        set({ status: "in-review", submittedAt: new Date().toISOString() });
      },
    }),
    { name: "artspace-verification", skipHydration: true }
  )
);
