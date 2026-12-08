import { create } from "zustand";
import { persist } from "zustand/middleware";
import { collectorWorks, collectorWorkToCartItem, SHIPPING_PER_ITEM } from "@/lib/collector-works";
import type { CartItem } from "./cart.store";

export interface Order {
  id: string;
  items: CartItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  placedAt: string;
  status: OrderStatus;
}

/** in-escrow: paid, waiting to ship · shipped: on its way · delivered: buyer confirmed, payment released. */
export type OrderStatus = "in-escrow" | "shipped" | "delivered";

interface OrdersState {
  orders: Order[];
  placeOrder: (order: Omit<Order, "id" | "placedAt" | "status">) => Order;
  confirmDelivery: (orderId: string) => void;
  clear: () => void;
}

function seedOrder(id: string, workIds: string[], placedAt: string, status: OrderStatus): Order {
  const items = workIds.map((wid) => {
    const work = collectorWorks.find((w) => w.id === wid);
    if (!work) throw new Error(`Unknown seed work: ${wid}`);
    return collectorWorkToCartItem(work);
  });
  const subtotal = items.reduce((sum, i) => sum + i.price, 0);
  const shipping = items.length * SHIPPING_PER_ITEM;
  return { id, items, subtotal, discount: 0, shipping, total: subtotal + shipping, placedAt, status };
}

/** Earlier purchases, so a new demo collector starts with a collection to look at. */
const seedOrders: Order[] = [
  seedOrder("ASP-3MX9A", ["cf"], "2026-07-01T10:20:00.000Z", "shipped"),
  seedOrder("ASP-7K2QD", ["rt"], "2026-05-14T15:05:00.000Z", "delivered"),
  seedOrder("ASP-1PZ4R", ["ld", "bw"], "2026-03-02T09:40:00.000Z", "delivered"),
  seedOrder("ASP-9QW2E", ["rm"], "2026-01-20T18:12:00.000Z", "delivered"),
];

function orderNumber() {
  return `ASP-${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

export const useOrdersStore = create<OrdersState>()(
  persist(
    (set) => ({
      orders: seedOrders,
      placeOrder: (input) => {
        const order: Order = {
          ...input,
          id: orderNumber(),
          placedAt: new Date().toISOString(),
          status: "in-escrow",
        };
        set((s) => ({ orders: [order, ...s.orders] }));
        return order;
      },
      confirmDelivery: (orderId) =>
        set((s) => ({
          orders: s.orders.map((o) => (o.id === orderId && o.status === "shipped" ? { ...o, status: "delivered" } : o)),
        })),
      clear: () => set({ orders: [] }),
    }),
    { name: "artspace-orders", skipHydration: true }
  )
);
