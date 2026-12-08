import { fmtUSD8 } from "@/lib/format";
// Small pieces shared by the dashboard screens.
import type { CSSProperties, ReactNode } from "react";
import type { PaymentGroup } from "@/lib/payments";

export const GROUP_COLOR: Record<PaymentGroup, string> = {
  released: "var(--ok)", escrow: "var(--escrow)", refunded: "var(--refund)", blocked: "var(--blocked)",
};

const GROUP_PATH: Record<PaymentGroup, string> = {
  released: "M5 12.5l4.5 4.5L19 7.5",
  escrow: "M12 6v6l4 2",
  refunded: "M9 7L4 12l5 5M4 12h11a5 5 0 0 0 0-10",
  blocked: "M6 6l12 12M18 6L6 18",
};

export const tint = (group: PaymentGroup) => ({ "--c": GROUP_COLOR[group] }) as CSSProperties;

export function StatusChip({ group, label }: { group: PaymentGroup; label: string }) {
  return <span className="chip" style={tint(group)}><i />{label}</span>;
}

/** Seller initial with a small status badge in the corner. */
export function Avatar({ initial, group }: { initial: string; group: PaymentGroup }) {
  return (
    <span className="avatar" style={tint(group)}>
      {initial}
      <span className="avatar-badge">
        <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={GROUP_PATH[group]} /></svg>
      </span>
    </span>
  );
}

export const scoreColor = (score: number, min: number) =>
  score < min ? "var(--blocked)" : score >= 70 ? "var(--ok)" : "var(--refund)";

export function ErrorCard({ title, text, details, onRetry }: { title: string; text: string; details?: string; onRetry: () => void }) {
  return (
    <div role="alert" className="error-card">
      <span className="error-icon">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5h.01" /></svg>
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>{title}</div>
        <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 3, lineHeight: 1.5 }}>{text}</div>
        <button type="button" onClick={onRetry}>Try again</button>
        {details && <details><summary>Details</summary><pre>{details}</pre></details>}
      </div>
    </div>
  );
}

export const Skeleton = ({ w = "100%", h = 10, r = 8 }: { w?: number | string; h?: number; r?: number }) => (
  <div className="sk" style={{ width: w, height: h, borderRadius: r, flex: "0 0 auto" }} />
);

export function SkeletonRows({ rows = 3 }: { rows?: number }): ReactNode {
  return (
    <div aria-busy="true" aria-label="Loading" style={{ display: "flex", flexDirection: "column", gap: 14, padding: 20 }}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Skeleton w={32} h={32} r={9} /><div style={{ flex: 1 }}><Skeleton /></div><Skeleton w={64} />
        </div>
      ))}
    </div>
  );
}

/** A tUSD8 amount with dim decimals: `12` bright, `.50` faint. */
export function Amt({ v }: { v: bigint }) {
  const [whole, cents] = fmtUSD8(v).split(".");
  return <>{whole}<span className="dec">.{cents}</span></>;
}
