"use client";

import { useEffect, useRef } from "react";

/**
 * Calls `apply` once after mount with the URL's `name` query parameter, if present.
 * Reading it in an effect (not useSearchParams) keeps statically rendered pages static.
 */
export function useQueryParamOnMount(name: string, apply: (value: string) => void) {
  const applyRef = useRef(apply);
  applyRef.current = apply;

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get(name);
    if (value) applyRef.current(value);
  }, [name]);
}
