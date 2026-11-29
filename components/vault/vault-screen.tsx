"use client";
import { useRef, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Skeleton } from "@/components/ui";
import { AGENT_ID, VAULT } from "@/lib/chain";
import { fmtUSD8 } from "@/lib/format";
import { shortAddr } from "@/lib/ui";
import { useVaultScreen, type VaultScreenData } from "./data";
import { Balance, Gauge, PqChip, ShieldCard, SpendingCard, VaultShield } from "./hero";
import { Feed, MobileFeed, ReputationGuard } from "./feed";
import { FloatingFreeze, FreezeCard } from "./freeze";

/** The id of a payment blocked since the page opened, so the shield can flash for it. 0 until then. */
function useNewBlock(activity: VaultScreenData["activity"]["data"]) {
  const latest = activity?.reduce((max, a) => (a.kind === "blocked" || a.kind === "mandate_invalid" ? Math.max(max, a.id) : max), 0);
  const [first, setFirst] = useState<number>();
  if (first === undefined && latest !== undefined) setFirst(latest);
  return first !== undefined && latest !== undefined && latest > first ? latest : 0;
}

function Bars({ counts, color, delay }: { counts: number[]; color: string; delay: number }) {
  const max = Math.max(1, ...counts);
  return (
    <div aria-hidden="true" style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 34 }}>
      {counts.map((n, i) => (
        <span key={i} style={{ width: 5, height: 4 + (n / max) * 26, borderRadius: 2, background: i === counts.length - 1 ? color : `color-mix(in srgb, ${color} 25%, transparent)`, transformOrigin: "bottom", animation: "bar .8s var(--ease-out) both", animationDelay: `${delay + i * 40}ms` }} />
      ))}
    </div>
  );
}

function Stats({ data }: { data: VaultScreenData }) {
  return (
    <div className="stats">
      {data.stats.map((s, i) => (
        <div key={s.label} className="stat" style={{ animationDelay: `${i * 60}ms` }}>
          <div>
            <div className="stat-label"><i style={{ background: s.color }} />{s.label}</div>
            <div className="stat-value mono">{s.value}</div>
          </div>
          <div className="web-only"><Bars counts={s.counts} color={s.color} delay={100 + i * 60} /></div>
        </div>
      ))}
    </div>
  );
}

function EmptyVault() {
  return (
    <section className="empty-vault">
      <svg width="120" height="132" viewBox="0 0 176 196" role="img" aria-label="Empty shield" style={{ animation: "float 4s ease-in-out infinite", color: "var(--accent)" }}>
        <path d="M88 14 L152 40 V96 C152 142 124 168 88 182 C52 168 24 142 24 96 V40 Z" fill="currentColor" fillOpacity=".03" stroke="currentColor" strokeOpacity=".6" strokeWidth="2" strokeDasharray="8 8" style={{ animation: "dash 2s linear infinite" }} />
        <path d="M88 70 v44 M66 92 h44" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-0.02em" }}>Fund your vault to get started</div>
      <div style={{ fontSize: 13.5, color: "var(--muted)", maxWidth: 320, lineHeight: 1.55 }}>Add tUSD8 and your agent can start paying sellers — always through escrow, always inside your rules.</div>
      <CopyButton value={VAULT} label={`Copy vault address ${shortAddr(VAULT)}`} />
    </section>
  );
}

/** Mobile hero: two pages (balance, spending), swiped or switched with the dots. */
function MobileHero({ data, pulse }: { data: VaultScreenData; pulse: number }) {
  const [page, setPage] = useState(0);
  const startX = useRef(0);
  const { v, status, spent, expiresIn, mandate } = data;
  if (!v || !status) return <section className="m-hero" aria-busy="true" aria-label="Loading vault" style={{ padding: 22, display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}><Skeleton w={112} h={124} r={16} /><Skeleton w="50%" h={32} /><Skeleton w="70%" /></section>;
  return (
    <section className={`m-hero${v.frozen ? " frozen" : ""}`}
      onTouchStart={(e) => { startX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - startX.current; if (Math.abs(dx) > 40) setPage(dx < 0 ? 1 : 0); }}>
      <div className="hero-dots" aria-hidden="true" />
      <div style={{ display: "flex", width: "200%", transform: `translateX(${page ? "-50%" : "0%"})`, transition: "transform .5s var(--ease-out)" }}>
        <div className="m-page" inert={page !== 0}>
          <VaultShield size="mobile" color={status.color} frozen={v.frozen} label={status.label} pulse={pulse} />
          <span className="status-pill small" style={{ "--c": status.color } as React.CSSProperties}><i />{status.label}</span>
          <Balance value={v.balance} size={40} />
          <PqChip mandate={mandate} />
          <div style={{ fontSize: 12, color: v.frozen ? "var(--frozen)" : "var(--muted)" }}>{v.frozen ? "Agent cannot pay" : `Agent #${AGENT_ID} · rules expire ${expiresIn}`}</div>
        </div>
        <div className="m-page" inert={page !== 1}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Today’s spending</span>
          <div style={{ marginTop: 6 }}><Gauge spent={spent} cap={v.maxPerDay} width={220} /></div>
          <div className="m-line" style={{ paddingTop: 12, borderTop: "1px dashed var(--border-strong)", marginTop: 6 }}><span>Per-payment cap</span><span className="mono">{fmtUSD8(v.maxPerPayment)} tUSD8</span></div>
          <div className="m-line"><span>Remaining today</span><span className="mono">{fmtUSD8(v.remainingToday)} tUSD8</span></div>
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "center", gap: 6, padding: "0 0 16px", position: "relative" }}>
        {["Show balance", "Show spending"].map((label, i) => (
          <button key={label} type="button" aria-label={label} onClick={() => setPage(i)}
            style={{ width: page === i ? 20 : 6, height: 6, borderRadius: 999, border: 0, padding: 0, background: page === i ? status.color : "var(--line-bright)", transition: "all .3s" }} />
        ))}
      </div>
    </section>
  );
}

export function VaultScreen() {
  const data = useVaultScreen();
  const blockedId = useNewBlock(data.activity.data);
  const { v, chain } = data;
  const empty = v && v.balance === BigInt(0);

  if (!v && chain.isError) {
    return (
      <div className="content">
        <div role="alert" className="error-card">
          <div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>Can’t read your vault</div>
            <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 3 }}>The network isn’t answering. Your money is not affected.</div>
            <button type="button" onClick={() => void chain.refetch()}>Try again</button>
            <details><summary>Details</summary><pre>{chain.error?.message}</pre></details>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="content">
      <div className="web-only">
        {empty ? <EmptyVault /> : <div style={{ display: "flex", flexWrap: "wrap", gap: 20 }}><ShieldCard data={data} pulse={blockedId} /><SpendingCard data={data} /></div>}
      </div>
      <div className="mob-only">{empty ? <EmptyVault /> : <MobileHero data={data} pulse={blockedId} />}</div>
      <Stats data={data} />
      <div className="web-only">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
          <Feed data={data} />
          <div style={{ flex: "1 1 300px", minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
            <ReputationGuard data={data} />
            {v && <FreezeCard frozen={v.frozen} />}
          </div>
        </div>
      </div>
      <div className="mob-only">
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}><MobileFeed data={data} /></div>
        {v && <FloatingFreeze frozen={v.frozen} />}
      </div>
    </div>
  );
}
