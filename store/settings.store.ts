import { create } from "zustand";
import { persist } from "zustand/middleware";

export type PayoutProvider = "paystack" | "stripe";
export type NotificationKey = "sales" | "commissions" | "comments" | "events";

interface SettingsState {
  payoutProvider: PayoutProvider | null;
  payoutCurrency: "NGN" | "USD" | "GBP";
  notifications: Record<NotificationKey, boolean>;
  setPayout: (provider: PayoutProvider, currency: SettingsState["payoutCurrency"]) => void;
  toggleNotification: (key: NotificationKey) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      payoutProvider: null,
      payoutCurrency: "NGN",
      notifications: { sales: true, commissions: true, comments: true, events: false },
      setPayout: (payoutProvider, payoutCurrency) => set({ payoutProvider, payoutCurrency }),
      toggleNotification: (key) => set((s) => ({ notifications: { ...s.notifications, [key]: !s.notifications[key] } })),
    }),
    { name: "artspace-settings", skipHydration: true }
  )
);
