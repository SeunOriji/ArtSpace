import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface EventBooking {
  /** Tickets or places reserved; 1 for an RSVP. */
  quantity: number;
  bookedAt: string;
}

interface EventBookingsState {
  bookings: Record<string, EventBooking>;
  book: (eventId: string, quantity: number) => void;
  cancel: (eventId: string) => void;
  clear: () => void;
}

export const useEventBookingsStore = create<EventBookingsState>()(
  persist(
    (set) => ({
      bookings: {},
      book: (eventId, quantity) =>
        set((s) => ({
          bookings: { ...s.bookings, [eventId]: { quantity, bookedAt: new Date().toISOString() } },
        })),
      cancel: (eventId) =>
        set((s) => {
          const bookings = { ...s.bookings };
          delete bookings[eventId];
          return { bookings };
        }),
      clear: () => set({ bookings: {} }),
    }),
    { name: "artspace-event-bookings", skipHydration: true }
  )
);
