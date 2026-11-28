import { useId } from "react";
import { Icon } from "@/components/icon";
import { Skeleton } from "@/components/ui";
import { AGENT_ID } from "@/lib/chain";
import { fmtUSD8 } from "@/lib/format";
import { shortAddr } from "@/lib/ui";
import type { VaultScreenData } from "./data";

const OUTER = "M88 14 L152 40 V96 C152 142 124 168 88 182 C52 168 24 142 24 96 V40 Z";
const origin = { transformOrigin: "88px 98px", transformBox: "view-box" as const };

/** Status shield. `pulse` changes each time a payment is blocked, replaying the red flash once. */
export function VaultShield({ size, color, frozen, label, pulse }: { size: "web" | "mobile"; color: string; frozen: boolean; label: string; pulse: number }) {
  const id = useId();
  const web = size === "web";
  const stroke = { stroke: color };
  return (
    <svg key={pulse} width={web ? 176 : 112} height={web ? 196 : 124} viewBox="0 0 176 196" role="img" aria-label={label}
      style={{ overflow: "visible", flex: "0 0 auto", animation: pulse ? "pulseRed 1s ease" : undefined }}>
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: color }} stopOpacity=".22" /><stop offset="1" style={{ stopColor: color }} stopOpacity=".02" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: color }} /><stop offset="1" style={{ stopColor: color }} stopOpacity={web ? 0.35 : 1} />
        </linearGradient>
      </defs>
      <g style={{ ...origin, animation: "scan 2.8s ease-out infinite" }}>
        <path d={OUTER} fill="none" style={stroke} strokeOpacity=".5" strokeWidth={web ? 1 : 1.5} />
      </g>
      <g style={{ ...origin, animation: "spin 26s linear infinite" }}>
        <circle cx="88" cy="98" r="86" fill="none" style={stroke} strokeOpacity={web ? 0.28 : 0.3} strokeWidth={web ? 1 : 1.5} strokeDasharray={web ? "2 9" : "2 10"} />
        <circle cx="88" cy="12" r={web ? 3 : 4} style={{ fill: color }} />
      </g>
      <path d={OUTER} fill={`url(#${id}f)`} stroke={`url(#${id}s)`} strokeWidth={web ? 2 : 2.5} strokeLinejoin="round" />
      {web && <path d="M88 34 L136 54 V96 C136 130 115 150 88 161 C61 150 40 130 40 96 V54 Z" fill="none" style={stroke} strokeOpacity=".18" />}
      {frozen ? (
        <path d={web ? "M88 74v48M67 86l42 24M109 86l-42 24" : "M88 72v52M65 85l46 26M111 85l-46 26"} style={stroke} strokeWidth={web ? 3 : 4} strokeLinecap="round" />
      ) : (
        <>
          <circle cx="88" cy="90" r={web ? 11 : 12} style={{ fill: color }} />
          <path d={web ? "M88 99 V118" : "M88 100 V120"} style={stroke} strokeWidth={web ? 7 : 8} strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function Balance({ value, size }: { value: bigint; size: number }) {
  const [whole, cents] = fmtUSD8(value).split(".");
  return (
    <div className="mono" style={{ display: "flex", alignItems: "baseline", gap: size > 50 ? 10 : 8, letterSpacing: "-0.04em" }}>
      <span style={{ fontSize: size, fontWeight: 600, lineHeight: 1 }}>{whole}<span style={{ color: "var(--muted)" }}>.{cents}</span></span>
      <span style={{ fontFamily: "var(--font-ui)", fontSize: size > 50 ? 16 : 13, color: "var(--muted)", letterSpacing: 0 }}>tUSD8</span>
    </div>
  );
}

/** "PQ-signed" only when the agent has verified the ML-DSA-65 signature over the live rules. */
export function PqChip({ mandate }: { mandate: VaultScreenData["mandate"] }) {
  const ok = mandate.data?.ok;
  const [text, color] = ok ? ["PQ-signed", "var(--accent)"]
    : mandate.data ? ["PQ check failed", "var(--blocked)"]
    : mandate.isError ? ["PQ check unavailable", "var(--muted)"]
    : ["Checking PQ rules", "var(--muted)"];
  return (
    <span className="pq-chip" title={mandate.data?.reason}>
      <span style={{ display: "flex", color }}><Icon name="pq-badge" size={13} stroke={1.8} /></span>
      {text} <span className="faint">·</span> <span className="mono" style={{ fontSize: 11 }}>ML-DSA-65</span>
    </span>
  );
}

export function ShieldCard({ data, pulse }: { data: VaultScreenData; pulse: number }) {
  const { v, status, mandate, expiresIn } = data;
  if (!v || !status) {
    return (
      <section className="hero-card" aria-busy="true" aria-label="Loading vault" style={{ display: "flex", gap: 36, alignItems: "center" }}>
        <Skeleton w={176} h={196} r={20} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14 }}><Skeleton w="38%" /><Skeleton w="62%" h={48} /><Skeleton w="80%" /><Skeleton w="48%" h={44} /></div>
      </section>
    );
  }
  return (
    <section className={`hero-card${v.frozen ? " frozen" : ""}`}>
      <div className="hero-dots" aria-hidden="true" />
      <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 36, flexWrap: "wrap" }}>
        <VaultShield size="web" color={status.color} frozen={v.frozen} label={status.label} pulse={pulse} />
        <div style={{ display: "flex", flexDirection: "column", gap: 14, minWidth: 0, flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span className="status-pill" style={{ "--c": status.color } as React.CSSProperties}><i />{status.label}</span>
            <PqChip mandate={mandate} />
          </div>
          <div>
            <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 6 }}>Vault balance</div>
            <Balance value={v.balance} size={58} />
          </div>
          <p style={{ margin: 0, fontSize: 13, color: v.frozen ? "var(--frozen)" : "var(--muted)", lineHeight: 1.5, maxWidth: 380 }}>{status.sub}</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 2 }}>
            <div className="meta-chip">
              <span style={{ background: "color-mix(in srgb, var(--accent) 10%, transparent)", color: "var(--accent)" }}><Icon name="agent" size={15} stroke={1.7} /></span>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 500 }}>Agent · ERC-8004 #{AGENT_ID}</div>
                <div className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>{shortAddr(v.agent)}</div>
              </div>
            </div>
            <div className="meta-chip">
              <span style={{ background: "var(--veil)", color: "var(--text-2)" }}><Icon name="clock" size={15} stroke={1.7} /></span>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 500 }}>Rules expire</div>
                <div style={{ fontSize: 11, color: "var(--muted)" }}>{expiresIn}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Gauge({ spent, cap, width }: { spent: bigint; cap: bigint; width: number }) {
  const id = useId();
  const used = cap > BigInt(0) ? Math.min(1, Number(spent) / Number(cap)) : 0;
  return (
    <div style={{ position: "relative", display: "flex", justifyContent: "center" }}>
      <svg width={width} height={Math.round(width * 0.56)} viewBox="0 0 200 112" role="img" aria-label={`Spent ${fmtUSD8(spent)} of ${fmtUSD8(cap)} tUSD8 today`}>
        <defs><linearGradient id={id} x1="0" x2="1"><stop offset="0" style={{ stopColor: "var(--escrow)" }} /><stop offset="1" style={{ stopColor: "var(--accent)" }} /></linearGradient></defs>
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" style={{ stroke: "var(--border)" }} strokeWidth="12" strokeLinecap="round" />
        {used > 0 && (
          <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke={`url(#${id})`} strokeWidth="12" strokeLinecap="round" strokeDasharray="251.3"
            strokeDashoffset={251.3 * (1 - used)} style={{ animation: "arc 1.4s var(--ease-out) .2s both", transition: "stroke-dashoffset .6s var(--ease-out)" }} />
        )}
      </svg>
      <div style={{ position: "absolute", bottom: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <span className="mono" style={{ fontSize: 30, fontWeight: 600, letterSpacing: "-0.03em" }}>{fmtUSD8(spent)}</span>
        <span style={{ fontSize: width > 200 ? 11 : 11.5, color: "var(--muted)" }}>of {fmtUSD8(cap)} tUSD8{width > 200 ? "" : " daily cap"}</span>
      </div>
    </div>
  );
}

export function SpendingCard({ data }: { data: VaultScreenData }) {
  const { v, spent, resetsIn, largestToday } = data;
  const share = v && v.maxPerPayment > BigInt(0) ? Math.min(100, (Number(largestToday) / Number(v.maxPerPayment)) * 100) : 0;
  return (
    <section className="spend-card">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>Today’s spending</span>
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, color: "var(--muted)" }}><Icon name="reset" size={12} stroke={2} />{resetsIn}</span>
      </div>
      {!v ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, marginTop: 24 }}><Skeleton w={200} h={110} r={100} /><Skeleton w="70%" /></div>
      ) : (
        <>
          <div style={{ marginTop: 18 }}><Gauge spent={spent} cap={v.maxPerDay} width={200} /></div>
          <div style={{ marginTop: 22, paddingTop: 18, borderTop: "1px dashed var(--border-strong)", display: "flex", flexDirection: "column", gap: 9 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><span style={{ color: "var(--muted)" }}>Per-payment cap</span><span className="mono">{fmtUSD8(v.maxPerPayment)} tUSD8</span></div>
            <div style={{ height: 6, borderRadius: 999, background: "var(--border)", overflow: "hidden" }}>
              <div style={{ width: `${share}%`, height: "100%", borderRadius: 999, background: "var(--accent)", animation: "grow 1.2s var(--ease-out) .4s both" }} />
            </div>
            <div style={{ fontSize: 11.5, color: "var(--faint)" }}>
              Remaining today <span className="mono" style={{ color: "var(--text-2)" }}>{fmtUSD8(v.remainingToday)}</span> · largest payment <span className="mono" style={{ color: "var(--text-2)" }}>{fmtUSD8(largestToday)}</span>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
