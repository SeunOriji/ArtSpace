"use client";

import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth.store";
import { useCartStore } from "@/store/cart.store";
import { useCollectorCommissionsStore } from "@/store/collector-commissions.store";
import { useEventBookingsStore } from "@/store/event-bookings.store";
import { useInteractionsStore } from "@/store/interactions.store";
import { useOrdersStore } from "@/store/orders.store";
import { useProfileStore } from "@/store/profile.store";

/**
 * Signs the user out and wipes their personal data (cart, orders, commissions, likes, saves, comments, event bookings, profile)
 * from this browser, so the next person to sign in on the same device can't see it.
 */
export function useSignOut() {
  const router = useRouter();

  return function signOut() {
    useAuthStore.getState().clearAuth();
    useCartStore.getState().reset();
    useOrdersStore.getState().clear();
    useCollectorCommissionsStore.getState().clear();
    useInteractionsStore.getState().reset();
    useEventBookingsStore.getState().clear();
    useProfileStore.getState().reset();
    router.push("/");
  };
}
