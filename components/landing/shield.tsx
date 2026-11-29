import { useId } from "react";

const OUTER = "M88 14 L152 40 V96 C152 142 124 168 88 182 C52 168 24 142 24 96 V40 Z";
const INNER = "M88 34 L136 54 V96 C136 130 115 150 88 161 C61 150 40 130 40 96 V54 Z";
const origin = { transformOrigin: "88px 98px", transformBox: "view-box" as const };

/** Hero shield. Turns red and pulses once while a blocked payment is showing. */
export function HeroShield({ large, blocked }: { large: boolean; blocked: boolean }) {
  const id = useId();
  const accent = blocked ? "var(--blocked)" : "var(--accent)";
  const stroke = { stroke: accent };
  const fill = { fill: accent, transition: "fill .4s" };
  return (
    <svg width={large ? 340 : 150} height={large ? 380 : 166} viewBox="0 0 176 196" role="img" aria-label="Custos shield"
      style={{ overflow: "visible", animation: blocked ? "pulseRed 1s ease" : "none", flex: "0 0 auto" }}>
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: accent }} stopOpacity={large ? 0.2 : 0.22} />
          <stop offset="1" style={{ stopColor: accent }} stopOpacity=".02" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: accent }} />
          <stop offset="1" style={{ stopColor: accent }} stopOpacity={large ? 0.3 : 1} />
        </linearGradient>
      </defs>
      <g style={{ ...origin, animation: "scan 3s ease-out infinite" }}>
        <path d={OUTER} fill="none" style={stroke} strokeOpacity=".5" strokeWidth={large ? 0.8 : 1.2} />
      </g>
      <g style={{ ...origin, animation: "spin 30s linear infinite" }}>
        <circle cx="88" cy="98" r={large ? 92 : 90} fill="none" style={stroke} strokeOpacity={large ? 0.25 : 0.28} strokeWidth={large ? 0.7 : 1} strokeDasharray={large ? "1.5 7" : "2 9"} />
        <circle cx="88" cy={large ? 6 : 8} r={large ? 2.4 : 3.2} style={{ fill: accent }} />
      </g>
      {large && (
        <g style={{ ...origin, animation: "spinr 46s linear infinite" }}>
          <circle cx="88" cy="98" r="80" fill="none" style={{ stroke: "var(--text)" }} strokeOpacity=".07" strokeWidth=".7" />
          <circle cx="168" cy="98" r="1.8" style={{ fill: "var(--escrow)" }} />
          <circle cx="8" cy="98" r="1.8" style={{ fill: "var(--refund)" }} />
        </g>
      )}
      <path d={OUTER} fill={`url(#${id}f)`} stroke={`url(#${id}s)`} strokeWidth={large ? 1.4 : 2} strokeLinejoin="round" />
      {large && <path d={INNER} fill="none" style={stroke} strokeOpacity=".16" strokeWidth=".8" />}
      <circle cx="88" cy="90" r={large ? 9 : 11} style={fill} />
      <path d={large ? "M88 98 V114" : "M88 99 V118"} style={{ ...stroke, transition: "stroke .4s" }} strokeWidth={large ? 6 : 7} strokeLinecap="round" />
    </svg>
  );
}
