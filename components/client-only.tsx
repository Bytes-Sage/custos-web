"use client";
import { useSyncExternalStore, type ReactNode } from "react";

const noop = () => () => {};

/**
 * Draws its children only in the browser. Screens show live data that the sidebar may already have
 * fetched by the time they start, so a server-drawn copy would not match.
 */
export function ClientOnly({ children }: { children: ReactNode }) {
  const inBrowser = useSyncExternalStore(noop, () => true, () => false);
  return inBrowser ? children : null;
}
