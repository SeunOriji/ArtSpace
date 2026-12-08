"use client";

import { useClerk } from "@clerk/nextjs";
import { useCartStore } from "@/store/cart.store";
import { useCommissionsStore } from "@/store/commissions.store";
import { useCollectorCommissionsStore } from "@/store/collector-commissions.store";
import { useEventBookingsStore } from "@/store/event-bookings.store";
import { useInteractionsStore } from "@/store/interactions.store";
import { useMessagesStore } from "@/store/messages.store";
import { useOrdersStore } from "@/store/orders.store";
import { useProfileStore } from "@/store/profile.store";

/**
 * Ends the Clerk session and wipes their personal data (cart, orders, commissions, likes, saves, comments, event bookings, profile)
 * from this browser, so the next person to sign in on the same device can't see it.
 */
export function useSignOut() {
  const { signOut } = useClerk();

  return async function handleSignOut() {
    useCartStore.getState().reset();
    useOrdersStore.getState().clear();
    useCollectorCommissionsStore.getState().clear();
    useCommissionsStore.getState().reset();
    useInteractionsStore.getState().reset();
    useMessagesStore.getState().reset();
    useEventBookingsStore.getState().clear();
    useProfileStore.getState().reset();
    await signOut({ redirectUrl: "/" });
  };
}
