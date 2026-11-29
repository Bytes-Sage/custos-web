"use client";
import { useState } from "react";
import { Icon } from "./icon";

/** Copies the full value; the label shows the shortened form. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };
  return (
    <button type="button" className="copy-btn" onClick={copy}>
      {copied ? "Copied" : label}<Icon name="copy" size={13} stroke={1.8} />
    </button>
  );
}

/** Inline copy control for a hash or address: shows the short form, copies the full one. */
export function CopyChip({ value, label, children, className = "copy-chip" }: { value: string; label: string; children: React.ReactNode; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };
  return (
    <button type="button" className={className} aria-label={`Copy ${label}`} onClick={copy}>
      {copied ? "Copied" : children}
      <span style={{ display: "flex", color: "var(--muted)" }}><Icon name="copy" size={12} stroke={2} /></span>
    </button>
  );
}
