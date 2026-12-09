import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Snapshot of a work at the time it was added, so any marketplace can put items in the cart. */
export interface CartItem {
  id: string;
  title: string;
  artist: string;
  mediumLabel: string;
  price: number;
  image?: string;
  city?: string;
  edition: string;
}

/** No address until the collector adds one at checkout. */
export const DEFAULT_DELIVERY_ADDRESS = "";

interface CartState {
  items: CartItem[];
  /** Where orders are delivered; kept when the cart empties after an order. */
  deliveryAddress: string;
  setDeliveryAddress: (address: string) => void;
  toggleItem: (item: CartItem) => void;
  removeItem: (id: string) => void;
  clear: () => void;
  /** Empties the cart and forgets the address (on sign-out). */
  reset: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      deliveryAddress: DEFAULT_DELIVERY_ADDRESS,
      setDeliveryAddress: (address) => set({ deliveryAddress: address }),
      toggleItem: (item) =>
        set((s) => ({
          items: s.items.some((i) => i.id === item.id)
            ? s.items.filter((i) => i.id !== item.id)
            : [...s.items, item],
        })),
      removeItem: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      clear: () => set({ items: [] }),
      reset: () => set({ items: [], deliveryAddress: DEFAULT_DELIVERY_ADDRESS }),
    }),
    { name: "artspace-cart-v3", skipHydration: true }
  )
);
