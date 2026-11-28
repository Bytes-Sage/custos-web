import { useId } from "react";

/** icons/logo.svg, with the colours swapped for theme variables. */
export function Logo({ size = 34 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" role="img" aria-label="Custos logo" style={{ flex: "0 0 auto" }}>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: "var(--accent-hi)" }} />
          <stop offset="1" style={{ stopColor: "var(--accent-deep)" }} />
        </linearGradient>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--logo-a)" }} />
          <stop offset="1" style={{ stopColor: "var(--logo-b)" }} />
        </linearGradient>
      </defs>
      <rect x="0.5" y="0.5" width="33" height="33" rx="10" fill={`url(#${id}t)`} style={{ stroke: "var(--logo-line)" }} />
      <path d="M23.6 11.2 A8.6 8.6 0 1 0 23.6 22.8" fill="none" stroke={`url(#${id}g)`} strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="17" cy="17" r="2.4" style={{ fill: "var(--accent)" }} />
      <rect x="23.2" y="15.2" width="5" height="3.6" rx="1.8" style={{ fill: "var(--accent)" }} fillOpacity=".45" />
    </svg>
  );
}
