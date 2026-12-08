import { create } from "zustand";
import {
  cancelOrder,
  confirmDelivery as confirmDeliveryOnServer,
  confirmPayment,
  getMyOrders,
  markShipped,
  type OrderRecord,
} from "@/app/actions/orders";

export type { OrderRecord };

/**
 * awaiting-payment: placed, the artist hasn't confirmed payment yet · paid: confirmed, waiting to ship ·
 * shipped: on its way · delivered: the buyer confirmed it arrived · cancelled.
 */
export type OrderStatus = "awaiting-payment" | "paid" | "shipped" | "delivered" | "cancelled";

export const toStatus = (s: OrderRecord["status"]): OrderStatus => s.replace("_", "-") as OrderStatus;

interface OrdersState {
  /** Orders the signed-in person placed. */
  orders: OrderRecord[];
  /** Orders for the signed-in artist's works. */
  sales: OrderRecord[];
  loaded: boolean;
  load: () => Promise<void>;
  /** Each resolves to an error to show, or null. */
  confirmDelivery: (orderId: string) => Promise<string | null>;
  confirmPayment: (orderId: string) => Promise<string | null>;
  markShipped: (orderId: string) => Promise<string | null>;
  cancel: (orderId: string) => Promise<string | null>;
  clear: () => void;
}

export const useOrdersStore = create<OrdersState>()((set, get) => {
  async function run(task: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    try {
      const result = await task();
      if (!result.ok) return result.error;
      await get().load();
      return null;
    } catch {
      return "Something went wrong. Check your connection.";
    }
  }

  return {
    orders: [],
    sales: [],
    loaded: false,
    load: async () => {
      const { asBuyer, asArtist } = await getMyOrders();
      set({ orders: asBuyer, sales: asArtist, loaded: true });
    },
    confirmDelivery: (id) => run(() => confirmDeliveryOnServer(id)),
    confirmPayment: (id) => run(() => confirmPayment(id)),
    markShipped: (id) => run(() => markShipped(id)),
    cancel: (id) => run(() => cancelOrder(id)),
    clear: () => set({ orders: [], sales: [], loaded: false }),
  };
});
