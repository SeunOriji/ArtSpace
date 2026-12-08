"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useNotificationsStore } from "@/store/notifications.store";
import { useCommissionsStore } from "@/store/commissions.store";
import { useCollectorCommissionsStore } from "@/store/collector-commissions.store";
import { useInteractionsStore } from "@/store/interactions.store";
import { useMessagesStore } from "@/store/messages.store";
import { useCartStore } from "@/store/cart.store";
import { useOrdersStore } from "@/store/orders.store";
import { useSettingsStore } from "@/store/settings.store";
import { useEventBookingsStore } from "@/store/event-bookings.store";
import { useProfileStore } from "@/store/profile.store";
import { useVerificationStore } from "@/store/verification.store";
import { LightboxProvider } from "@/components/artwork-lightbox";

// These stores persist to localStorage with `skipHydration: true`, so their
// initial state matches the server on first render. Rehydrating them here,
// after mount, brings in the real saved values without causing a
// server/client hydration mismatch.
function useRehydratePersistedStores() {
  useEffect(() => {
    useCommissionsStore.persist.rehydrate();
    useInteractionsStore.persist.rehydrate();
    useCartStore.persist.rehydrate();
    useProfileStore.persist.rehydrate();
  }, []);
}

// Everything personal (likes, saves, messages, commissions, orders, bookings, notifications, settings)
// lives in the database: load them for whoever is signed in,
// and check the inbox every half minute so the unread badge stays current.
function useSyncInteractions() {
  const { isLoaded, userId } = useAuth();
  useEffect(() => {
    if (!isLoaded) return;
    useMessagesStore.getState().reset();
    useCommissionsStore.getState().reset();
    useCollectorCommissionsStore.getState().clear();
    useOrdersStore.getState().clear();
    useEventBookingsStore.getState().clear();
    useNotificationsStore.getState().reset();
    useSettingsStore.getState().reset();
    useVerificationStore.getState().reset();
    if (!userId) return;
    void useSettingsStore.getState().load().catch(() => {});
    void useVerificationStore.getState().load().catch(() => {});
    void useInteractionsStore.getState().syncFromServer().catch(() => {});
    void useEventBookingsStore.getState().load().catch(() => {});
    const refreshInbox = () => {
      if (document.visibilityState !== "visible") return;
      void useMessagesStore.getState().refresh().catch(() => {});
      void useCommissionsStore.getState().load().catch(() => {});
      void useCollectorCommissionsStore.getState().load().catch(() => {});
      void useOrdersStore.getState().load().catch(() => {});
      void useNotificationsStore.getState().load().catch(() => {});
    };
    refreshInbox();
    const timer = window.setInterval(refreshInbox, 30_000);
    return () => window.clearInterval(timer);
  }, [isLoaded, userId]);
}

export function Providers({ children }: { children: React.ReactNode }) {
  useRehydratePersistedStores();
  useSyncInteractions();

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <LightboxProvider>{children}</LightboxProvider>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
