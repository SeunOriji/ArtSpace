"use client";

import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth.store";
import { useCartStore } from "@/store/cart.store";
import { useInteractionsStore } from "@/store/interactions.store";
import { useOrdersStore } from "@/store/orders.store";

/**
 * Signs the user out and wipes their personal data (cart, orders, likes, saves, comments)
 * from this browser, so the next person to sign in on the same device can't see it.
 */
export function useSignOut() {
  const router = useRouter();

  return function signOut() {
    useAuthStore.getState().clearAuth();
    useCartStore.getState().clear();
    useOrdersStore.getState().clear();
    useInteractionsStore.getState().reset();
    router.push("/");
  };
}
