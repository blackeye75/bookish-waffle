"use client";

import { useSyncExternalStore } from "react";

const DARK = "(prefers-color-scheme: dark)";

function subscribe(onChange: () => void) {
  const m = matchMedia(DARK);
  m.addEventListener("change", onChange);
  return () => m.removeEventListener("change", onChange);
}

/** Follows the OS dark-mode setting; false during server render. */
export function useDark() {
  return useSyncExternalStore(subscribe, () => matchMedia(DARK).matches, () => false);
}
