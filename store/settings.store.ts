import { create } from "zustand";
import {
  getMySettings,
  saveMySettings,
  type AccountSettings,
  type NotificationKey,
  type PayoutProvider,
} from "@/app/actions/account";

export type { NotificationKey, PayoutProvider };

interface SettingsState extends AccountSettings {
  loaded: boolean;
  load: () => Promise<void>;
  setPayout: (provider: PayoutProvider, currency: AccountSettings["payoutCurrency"]) => Promise<string | null>;
  toggleNotification: (key: NotificationKey) => void;
  reset: () => void;
}

const defaults: AccountSettings = {
  notifications: { sales: true, commissions: true, comments: true, events: true, messages: true, follows: true },
  payoutProvider: null,
  payoutCurrency: "NGN",
};

const pick = (s: SettingsState): AccountSettings => ({
  notifications: s.notifications,
  payoutProvider: s.payoutProvider,
  payoutCurrency: s.payoutCurrency,
});

/** The signed-in person's settings, saved to their account. Changes show at once and undo if saving fails. */
export const useSettingsStore = create<SettingsState>()((set, get) => {
  async function save(next: AccountSettings) {
    const before = pick(get());
    set(next);
    try {
      const result = await saveMySettings(next);
      if (result.ok) return null;
      set(before);
      return result.error;
    } catch {
      set(before);
      return "Couldn't save. Check your connection.";
    }
  }

  return {
    ...defaults,
    loaded: false,
    load: async () => set({ ...(await getMySettings()), loaded: true }),
    setPayout: (payoutProvider, payoutCurrency) => save({ ...pick(get()), payoutProvider, payoutCurrency }),
    toggleNotification: (key) => {
      const s = get();
      void save({ ...pick(s), notifications: { ...s.notifications, [key]: !s.notifications[key] } });
    },
    reset: () => set({ ...defaults, loaded: false }),
  };
});
