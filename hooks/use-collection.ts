"use client";

import { useMemo } from "react";
import type { CartItem } from "@/store/cart.store";
import { useOrdersStore, type OrderStatus } from "@/store/orders.store";
import { useHasMounted } from "@/hooks/use-has-mounted";

export interface CollectionPiece extends CartItem {
  orderId: string;
  status: OrderStatus;
  acquiredAt: string;
  /** Stable per order and work, e.g. COA-7K2QD-RT. */
  certificateNo: string;
}

/** Every work the collector has bought, newest first; empty until mounted to avoid a hydration mismatch. */
export function useCollection(): CollectionPiece[] {
  const hasMounted = useHasMounted();
  const orders = useOrdersStore((s) => s.orders);

  return useMemo(() => {
    if (!hasMounted) return [];
    return orders.flatMap((order) =>
      order.items.map((item) => ({
        ...item,
        orderId: order.id,
        status: order.status,
        acquiredAt: order.placedAt,
        certificateNo: `COA-${order.id.replace(/^ASP-/, "")}-${item.id.toUpperCase()}`,
      }))
    );
  }, [hasMounted, orders]);
}
