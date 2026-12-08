import { create } from "zustand";
import { bookEvent, cancelBooking, getMyBookings } from "@/app/actions/orders";

export interface EventBooking {
  /** Tickets or places reserved; 1 for an RSVP. */
  quantity: number;
  bookedAt: string;
}

interface EventBookingsState {
  bookings: Record<string, EventBooking>;
  load: () => Promise<void>;
  book: (eventId: string, quantity: number) => void;
  cancel: (eventId: string) => void;
  clear: () => void;
}

/** The signed-in person's event bookings, saved to their account. Changes show at once and undo if saving fails. */
export const useEventBookingsStore = create<EventBookingsState>()((set, get) => ({
  bookings: {},
  load: async () => set({ bookings: await getMyBookings() }),
  book: (eventId, quantity) => {
    const before = get().bookings;
    set({ bookings: { ...before, [eventId]: { quantity, bookedAt: new Date().toISOString() } } });
    bookEvent(eventId, quantity).then(
      (r) => !r.ok && set({ bookings: before }),
      () => set({ bookings: before })
    );
  },
  cancel: (eventId) => {
    const before = get().bookings;
    const bookings = { ...before };
    delete bookings[eventId];
    set({ bookings });
    cancelBooking(eventId).then(
      (r) => !r.ok && set({ bookings: before }),
      () => set({ bookings: before })
    );
  },
  clear: () => set({ bookings: {} }),
}));
