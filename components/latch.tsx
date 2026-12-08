import type { CSSProperties } from "react";

/** The Custos latch: an open C with a centre dot and a pill beside the gap.
 *  Ported from latch(o) in the mobile prototype. SVG + CSS only. */
export type LatchProps = {
  size: number;
  /** Hold progress 0→1: the gap closes and the pill slides in. */
  progress?: number;
  frozen?: boolean;
  glow?: boolean;
  /** Glow opacity; defaults to .22 (.28 when frozen). */
  glowOpacity?: number;
  breath?: boolean;
  linking?: boolean;
  linkProgress?: number;
  color?: string;
  /** Stroke width; 11 reads better at small sizes. */
  stroke?: number;
  /** Outline colour cut around the locked pill (match the background). */
  cut?: string;
  label?: string;
  className?: string;
};

const R = 38;
const C = 2 * Math.PI * R;

export function Latch({
  size, progress = 0, frozen = false, glow = false, glowOpacity, breath = false,
  linking = false, linkProgress = 0, color, stroke, cut = "var(--bg)", label, className,
}: LatchProps) {
  const p = frozen ? 1 : Math.max(0, Math.min(1, progress));
  const col = color ?? (frozen ? "var(--frozen)" : "var(--accent)");
  const sw = stroke ?? (size < 48 ? 11 : 9);
  const ring: CSSProperties = { stroke: col, strokeWidth: sw, strokeLinecap: "round" };

  let body;
  if (linking) {
    body = (
      <>
        <circle cx={60} cy={60} r={R} fill="none" style={{ stroke: col, strokeWidth: 3, strokeDasharray: "2 7", opacity: 0.55 }} />
        <circle cx={60} cy={60} r={R} fill="none" transform="rotate(-90 60 60)"
          style={{ ...ring, strokeDasharray: `${C * Math.max(0, Math.min(1, linkProgress))} ${C}`, transition: "stroke-dasharray .9s var(--ease-out)" }} />
        <circle cx={60} cy={60} r={7} style={{ fill: col }} />
      </>
    );
  } else {
    const gap = 58 * (1 - p);
    const px = 98 + 15 * (1 - p);
    body = (
      <g className={frozen ? "latch-lock" : undefined}>
        <circle cx={60} cy={60} r={R} fill="none" transform={`rotate(${gap / 2} 60 60)`}
          style={{ ...ring, strokeDasharray: `${(C * (360 - gap)) / 360} ${C}`, transition: "stroke .45s" }} />
        <circle cx={60} cy={60} r={7} style={{ fill: col, transition: "fill .45s" }} />
        <rect x={px - 5} y={49} width={10} height={22} rx={5}
          style={{ fill: col, stroke: cut, strokeWidth: p > 0.98 ? 3 : 0, transition: "fill .45s",
            animation: breath ? "pillBreath 3.4s ease-in-out infinite" : undefined }} />
      </g>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" className={className}
      aria-label={label ?? (frozen ? "Vault frozen" : "Vault active")}
      style={{ overflow: "visible", display: "block", flex: "0 0 auto" }}>
      {glow && (
        <circle cx={60} cy={60} r={44} style={{
          fill: col, filter: "blur(16px)", opacity: glowOpacity ?? (frozen ? 0.28 : 0.22),
          transformOrigin: "60px 60px", transformBox: "view-box",
          animation: breath ? "cBreath 3.4s ease-in-out infinite" : undefined, transition: "fill .45s, opacity .6s",
        }} />
      )}
      {body}
    </svg>
  );
}
