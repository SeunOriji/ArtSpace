import { create } from "zustand";
import { bookEvent, cancelBooking, getMyBookings } from "@/app/actions/orders";

export interface EventBooking {
  /** Tickets or places reserved; 1 for an RSVP. */
  quantity: number;
  /** The ticket tier's name; empty for free events. */
  tier: string;
  bookedAt: string;
}

interface EventBookingsState {
  bookings: Record<string, EventBooking>;
  load: () => Promise<void>;
  /** Resolves to an error to show, or null. */
  book: (eventId: string, quantity: number, tier?: string) => Promise<string | null>;
  cancel: (eventId: string) => Promise<string | null>;
  clear: () => void;
}

/** The signed-in person's event bookings, saved to their account. Changes show at once and undo if saving fails. */
export const useEventBookingsStore = create<EventBookingsState>()((set, get) => ({
  bookings: {},
  load: async () => set({ bookings: await getMyBookings() }),
  book: async (eventId, quantity, tier = "") => {
    const before = get().bookings;
    set({ bookings: { ...before, [eventId]: { quantity, tier, bookedAt: new Date().toISOString() } } });
    try {
      const r = await bookEvent(eventId, quantity, tier);
      if (r.ok) return null;
      set({ bookings: before });
      return r.error;
    } catch {
      set({ bookings: before });
      return "Couldn't save your booking. Check your connection.";
    }
  },
  cancel: async (eventId) => {
    const before = get().bookings;
    const bookings = { ...before };
    delete bookings[eventId];
    set({ bookings });
    try {
      const r = await cancelBooking(eventId);
      if (r.ok) return null;
      set({ bookings: before });
      return r.error;
    } catch {
      set({ bookings: before });
      return "Couldn't cancel. Check your connection.";
    }
  },
  clear: () => set({ bookings: {} }),
}));
