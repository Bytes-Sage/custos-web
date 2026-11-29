"use client";
import { useSyncExternalStore } from "react";

export const THEMES = ["obsidian", "ivory", "lattice"] as const;
export type Theme = (typeof THEMES)[number];
const KEY = "custos-theme";

/** Runs in <head> before first paint so a saved theme never flashes. */
export const themeScript = `try{var t=localStorage.getItem("${KEY}");if(${JSON.stringify(THEMES)}.indexOf(t)>0)document.documentElement.dataset.theme=t}catch(e){}`;

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => void listeners.delete(cb); };
const read = () => (document.documentElement.dataset.theme as Theme | undefined) ?? "obsidian";

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(KEY, theme); } catch { /* private window: theme lasts for this visit */ }
  listeners.forEach((l) => l());
}

export const useTheme = () => useSyncExternalStore<Theme>(subscribe, read, () => "obsidian");
