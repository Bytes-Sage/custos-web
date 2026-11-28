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
