"use client";
import { useId, useState } from "react";
import Link from "next/link";
import { useBalance } from "wagmi";
import { formatEther, parseEther, zeroAddress } from "viem";
import { CopyChip } from "@/components/copy-button";
import { Latch } from "@/components/latch";
import { CHAIN_ID } from "@/lib/env";
import { useWallet } from "@/lib/hooks";
import { useFrozenBy, useGuardian, useVaultActions } from "@/lib/vault";
import { HoldPill, latchFor, useFreeze } from "./freeze";
import { Icon } from "@/components/icon";
import { Skeleton, Amt } from "@/components/ui";
import { AGENT_ID } from "@/lib/chain";
import { fmtUSD8 } from "@/lib/format";
import { shortAddr } from "@/lib/ui";
import type { VaultScreenData } from "./data";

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

/** "Today left" ring: what the agent can still spend today, out of the daily cap. */
function TodayRing({ left, cap }: { left: bigint; cap: bigint }) {
  const share = cap > BigInt(0) ? Math.min(1, Number(left) / Number(cap)) : 0;
  const r = 34, C = 2 * Math.PI * r;
  const [whole, cents] = fmtUSD8(left).split(".");
  return (
    <div className="today-ring" role="img" aria-label={`${fmtUSD8(left)} of ${fmtUSD8(cap)} tUSD8 left today`}>
      <svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true">
        <circle cx="44" cy="44" r={r} fill="none" style={{ stroke: "var(--border)" }} strokeWidth="7" />
        <circle cx="44" cy="44" r={r} fill="none" transform="rotate(-90 44 44)" style={{ stroke: "var(--accent)", transition: "stroke-dasharray .6s var(--ease-out)" }}
          strokeWidth="7" strokeLinecap="round" strokeDasharray={`${C * share} ${C}`} />
      </svg>
      <div className="today-ring-label">
        <span className="mono">{whole}<span className="dec">.{cents}</span></span>
        <span>left today</span>
      </div>
    </div>
  );
}

/** Vault hero: the live latch, the hold pill, the balance and the quick facts. */
export function LatchCard({ data, pulse }: { data: VaultScreenData; pulse: number }) {
  const { v, status, mandate, expiresIn, resetsIn } = data;
  const frozen = !!v?.frozen;
  const by = useFrozenBy(v?.frozen);
  const { guardian } = useGuardian();
  const f = useFreeze(frozen);
  if (!v || !status) {
    return (
      <section className="hero-card" aria-busy="true" aria-label="Loading vault" style={{ display: "flex", gap: 36, alignItems: "center" }}>
        <Skeleton w={200} h={200} r={100} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14 }}><Skeleton w="38%" /><Skeleton w="62%" h={48} /><Skeleton w="80%" /><Skeleton w="48%" h={44} /></div>
      </section>
    );
  }
  const byPhone = !!by && !!guardian && by.toLowerCase() === guardian.toLowerCase();
  const chip = frozen ? (by ? `❄ Frozen by ${byPhone ? "phone" : "owner"}` : "❄ Frozen") : status.label === "Active · guarding" ? "Active" : status.label;
  const idle = !frozen && f.hold.progress === 0 && !f.actions.pending;
  return (
    <section className={`hero-card latch-hero${frozen ? " frozen" : ""}`}>
      <div className="hero-dots" aria-hidden="true" />
      <div className="latch-col">
        <div key={pulse} style={{ animation: pulse ? "pulseRed 1s ease" : undefined }}>
          <Latch size={200} glow breath={idle} cut="var(--surface)" {...latchFor(frozen, f.hold.progress)}
            label={frozen ? "Vault frozen" : f.hold.progress > 0 ? "Vault closing" : "Vault active"} />
        </div>
        <HoldPill f={f} frozen={frozen} />
      </div>
      <div className="latch-info">
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span className="status-pill" style={{ "--c": status.color } as React.CSSProperties}>{!frozen && <i />}{chip}</span>
          <PqChip mandate={mandate} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 28, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 6 }}>Vault balance</div>
            <Balance value={v.balance} size={58} />
          </div>
          <TodayRing left={v.remainingToday} cap={v.maxPerDay} />
        </div>
        <p style={{ margin: 0, fontSize: 13, color: frozen ? "var(--frozen)" : "var(--muted)", lineHeight: 1.5, maxWidth: 420 }}>{status.sub}</p>
        <div className="facts">
          <div><span>Per payment</span><b className="mono"><Amt v={v.maxPerPayment} /></b></div>
          <div><span>Per day</span><b className="mono"><Amt v={v.maxPerDay} /></b></div>
          <div><span>Rules expire</span><b>{expiresIn}</b></div>
          <div><span>Min seller score</span><b className="mono">≥ {v.minSellerScore}</b></div>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div className="meta-chip">
            <span style={{ background: "color-mix(in srgb, var(--accent) 10%, transparent)", color: "var(--accent)" }}><Icon name="agent" size={15} stroke={1.7} /></span>
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 500 }}>Agent · ERC-8004 #{AGENT_ID}</div>
              <div className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>{shortAddr(v.agent)}</div>
            </div>
          </div>
          <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, color: "var(--muted)" }}><Icon name="reset" size={12} stroke={2} />Daily cap {resetsIn.toLowerCase()}</span>
        </div>
      </div>
    </section>
  );
}

/** The phone that can freeze (never spend). Linked or not, its gas, and Link / Remove. */
export function GuardianCard() {
  const g = useGuardian();
  const wallet = useWallet();
  const actions = useVaultActions();
  const [armed, setArmed] = useState(false);
  const phone = g.guardian && g.guardian !== zeroAddress ? g.guardian : undefined;
  const gas = useBalance({ address: phone, chainId: CHAIN_ID, query: { enabled: !!phone, refetchInterval: 15_000 } });
  const canEdit = wallet.isOwner && !wallet.wrongNetwork && !actions.pending;
  const low = gas.data && gas.data.value < parseEther("0.002");
  return (
    <section className="guardian-card">
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Latch size={36} frozen={false} linking={!phone} linkProgress={phone ? 1 : 0} color={phone ? "var(--accent)" : "var(--muted)"} cut="var(--surface)" label={phone ? "Phone linked" : "No phone linked"} />
        <div style={{ lineHeight: 1.3 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>Guardian phone</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>{!g.supported ? "This vault has no phone guardian." : phone ? "Can freeze. Can never spend." : "Not linked"}</div>
        </div>
      </div>
      {phone ? (
        <div className="guardian-rows">
          <div><span>Phone key</span><CopyChip value={phone} label={`phone address ${shortAddr(phone)}`}><span className="mono">{shortAddr(phone)}</span></CopyChip></div>
          <div><span>Phone gas</span><span className="mono" style={{ color: low ? "var(--refund)" : undefined }}>{gas.data ? `${Number(formatEther(gas.data.value)).toFixed(3)} ${gas.data.symbol}` : "—"}</span></div>
        </div>
      ) : g.supported ? (
        <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)", lineHeight: 1.5 }}>Link your phone with one QR scan. Its key can only freeze the vault, so you can stop the agent from anywhere.</p>
      ) : null}
      {g.supported && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link href="/app/settings#mobile" className="ghost-btn">{phone ? "Phone settings" : "Link phone"}</Link>
          {phone && (armed ? (
            <>
              <button type="button" className="ghost-btn danger" disabled={!canEdit} onClick={() => { setArmed(false); void actions.setGuardian(zeroAddress); }}>
                {actions.pending ? "Confirm in wallet…" : "Yes, remove"}
              </button>
              <button type="button" className="ghost-btn" onClick={() => setArmed(false)}>Cancel</button>
            </>
          ) : (
            <button type="button" className="ghost-btn" disabled={!canEdit} title={canEdit ? undefined : "Only the owner can remove the phone"} onClick={() => setArmed(true)}>Remove phone</button>
          ))}
        </div>
      )}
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
        <span className="mono" style={{ fontSize: 30, fontWeight: 600, letterSpacing: "-0.03em" }}><Amt v={spent} /></span>
        <span style={{ fontSize: width > 200 ? 11 : 11.5, color: "var(--muted)" }}>of <Amt v={cap} /> tUSD8{width > 200 ? "" : " daily cap"}</span>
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
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><span style={{ color: "var(--muted)" }}>Per-payment cap</span><span className="mono"><Amt v={v.maxPerPayment} /> tUSD8</span></div>
            <div style={{ height: 6, borderRadius: 999, background: "var(--border)", overflow: "hidden" }}>
              <div style={{ width: `${share}%`, height: "100%", borderRadius: 999, background: "var(--accent)", animation: "grow 1.2s var(--ease-out) .4s both" }} />
            </div>
            <div style={{ fontSize: 11.5, color: "var(--faint)" }}>
              Remaining today <span className="mono" style={{ color: "var(--text-2)" }}><Amt v={v.remainingToday} /></span> · largest payment <span className="mono" style={{ color: "var(--text-2)" }}><Amt v={largestToday} /></span>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
