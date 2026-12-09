"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Persisted zustand stores rehydrate from localStorage on the client, so their
 * values can differ from the server-rendered default state on first paint.
 * Gate any UI derived from persisted state behind this to avoid a hydration
 * mismatch: it is false on the server and during hydration, true afterwards.
 */
export function useHasMounted() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
