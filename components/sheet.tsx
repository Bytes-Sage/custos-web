"use client";
import { useEffect, type ReactNode } from "react";

/** Mobile bottom sheet with a dimmed backdrop. Escape closes it. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="mob-only">
      <button type="button" className="sheet-scrim" aria-label="Close details" onClick={onClose} />
      <section role="dialog" aria-modal="true" aria-label={label} className="sheet scroll-keep">
        <div className="sheet-grip" />
        {children}
      </section>
    </div>
  );
}
