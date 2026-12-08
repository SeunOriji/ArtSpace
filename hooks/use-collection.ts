"use client";

import { useMemo } from "react";
import type { CartItem } from "@/store/cart.store";
import { toStatus, useOrdersStore, type OrderStatus } from "@/store/orders.store";

export interface CollectionPiece extends CartItem {
  orderId: string;
  orderNumber: string;
  artistUsername: string;
  status: OrderStatus;
  acquiredAt: string;
  /** Stable per order and work, e.g. COA-7K2QDX-1A2B3C. */
  certificateNo: string;
}

/** Every work the collector has ordered (not cancelled), newest first. */
export function useCollection(): CollectionPiece[] {
  const orders = useOrdersStore((s) => s.orders);

  return useMemo(
    () =>
      orders
        .filter((o) => o.status !== "cancelled")
        .flatMap((order) =>
          order.items.map((item, i) => ({
            id: item.workId ?? `${order.id}-${i}`,
            title: item.title,
            artist: order.artist.name,
            artistUsername: order.artist.username,
            mediumLabel: item.medium,
            price: item.price,
            image: item.imageUrl,
            edition: item.edition,
            orderId: order.id,
            orderNumber: order.number,
            status: toStatus(order.status),
            acquiredAt: order.paidAt ?? order.createdAt,
            certificateNo: `COA-${order.number.replace(/^ASP-/, "")}-${(item.workId ?? String(i)).slice(0, 6).toUpperCase()}`,
          }))
        ),
    [orders]
  );
}
