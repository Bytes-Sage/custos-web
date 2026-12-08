"use client";
import { useSyncExternalStore } from "react";
import { Latch } from "./latch";

export type ToastKind = "ok" | "block" | "refund" | "frozen" | "unfrozen";
interface Toast { id: number; kind: ToastKind; title: string; sub: string }

const EMPTY: Toast[] = [];
let items = EMPTY;
let next = 1;
const listeners = new Set<() => void>();
const emit = (list: Toast[]) => { items = list; listeners.forEach((l) => l()); };

export function toast(kind: ToastKind, title: string, sub: string) {
  const id = next++;
  emit([...items, { id, kind, title, sub }]);
  setTimeout(() => emit(items.filter((t) => t.id !== id)), 5000);
}

const PATHS = { ok: "M5 12.5l4.5 4.5L19 7.5", block: "M6 6l12 12M18 6L6 18", refund: "M9 7L4 12l5 5M4 12h11a5 5 0 0 0 0-10" };
const COLORS = { ok: "var(--ok)", block: "var(--blocked)", refund: "var(--refund)", frozen: "var(--frozen)", unfrozen: "var(--accent)" };

export function Toasts() {
  const list = useSyncExternalStore((cb) => { listeners.add(cb); return () => void listeners.delete(cb); }, () => items, () => EMPTY);
  return (
    <div className="toasts">
      {list.map((t) => (
        <div key={t.id} role="status" className="toast" style={{ "--c": COLORS[t.kind] } as React.CSSProperties}>
          <span className="toast-icon">
            {t.kind === "frozen" || t.kind === "unfrozen" ? <Latch size={18} frozen={t.kind === "frozen"} cut="transparent" label={t.title} /> : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[t.kind]} /></svg>}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600 }}>{t.title}</div>
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>{t.sub}</div>
          </div>
          <span className="toast-timer" />
        </div>
      ))}
    </div>
  );
}
