"use client";

import { useEffect, useEffectEvent } from "react";

/**
 * Calls `apply` once after mount with the URL's `name` query parameter, if present.
 * Reading it in an effect (not useSearchParams) keeps statically rendered pages static.
 */
export function useQueryParamOnMount(name: string, apply: (value: string) => void) {
  const onValue = useEffectEvent(apply);

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get(name);
    if (value) onValue(value);
  }, [name]);
}
