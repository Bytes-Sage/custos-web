"use client";
import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { Sheet } from "@/components/sheet";
import { ErrorCard, SkeletonRows, scoreColor, Amt } from "@/components/ui";
import type { EscrowRow, SellerInfo } from "@/lib/api";
import { useEscrows, useNow, useSellers } from "@/lib/hooks";
import { timeLabel } from "@/lib/payments";
import { scoreAfter, useReviews, type Review } from "@/lib/reputation";
import { shortAddr } from "@/lib/ui";
import { useVaultState } from "@/lib/vault";

type Kind = "trusted" | "allowed" | "new" | "cut";
const kindOf = (s: SellerInfo, min: number): Kind => (s.score < min ? "cut" : s.reviews === 0 ? "new" : s.score >= 70 ? "trusted" : "allowed");
const STATE: Record<Kind, string> = { trusted: "Trusted", allowed: "Allowed", new: "New", cut: "Cut off by reputation" };
const TAGS: Record<string, { color: string; text: string }> = {
  delivered: { color: "var(--ok)", text: "Delivered · released · review 100" },
  refunded: { color: "var(--refund)", text: "No delivery · refunded · review 0" },
  rejected: { color: "var(--blocked)", text: "Rejected by agent · refunded · review 20" },
};

const paths = (s: SellerInfo) => s.services.map((x) => { try { return new URL(x.endpoint).pathname; } catch { return x.endpoint; } }).join(" · ");
const price = (s: SellerInfo) => {
  const all = [...new Set(s.services.map((x) => x.price.replace(/\s*tUSD8$/i, "")))];
  return all.length === 1 ? all[0] : all.join(" / ");
};

function Ring({ score, color, size, stroke = 5, delay = 0 }: { score: number; color: string; size: number; stroke?: number; delay?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" role="img" aria-label={`Score ${score} of 100`} style={{ flex: "0 0 auto" }}>
      <circle cx="36" cy="36" r="30" fill="none" style={{ stroke: "var(--border)" }} strokeWidth={stroke} />
      <circle cx="36" cy="36" r="30" fill="none" strokeWidth={stroke} strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - score / 100} transform="rotate(-90 36 36)"
        style={{ stroke: color, animation: "draw 1.4s var(--ease-out) both", animationDelay: `${delay}ms` }} />
      <text x="36" y="42" textAnchor="middle" className="mono" fontSize="18" fontWeight="600" style={{ fill: "var(--text)" }}>{score}</text>
    </svg>
  );
}

/** The last ten settled escrows, oldest first. */
function History({ reviews, delay }: { reviews: Review[] | undefined; delay: number }) {
  const last = (reviews ?? []).slice(-10);
  return (
    <span aria-label="Last 10 escrows" style={{ display: "flex", gap: 5 }}>
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} title={last[i] ? TAGS[last[i].tag]?.text : undefined} className="hist-dot"
          style={{ background: last[i] ? TAGS[last[i].tag]?.color : "transparent", boxShadow: last[i] ? "none" : "inset 0 0 0 1px var(--line-bright)", animationDelay: `${delay + i * 35}ms` }} />
      ))}
    </span>
  );
}

const WEEK = 7 * 86_400_000;

/** Payments to this seller per week, the last 8 weeks (oldest first), coloured by the seller's score band. */
function Weeks({ escrows, now, color, delay }: { escrows: EscrowRow[]; now: number | null; color: string; delay: number }) {
  const counts = Array.from({ length: 8 }, (_, i) => {
    if (!now) return 0;
    const end = now - (7 - i) * WEEK;
    return escrows.filter((e) => e.createdAt > end - WEEK && e.createdAt <= end).length;
  });
  const max = Math.max(1, ...counts);
  return (
    <span className="weeks" role="img" aria-label={`Payments per week, last 8 weeks: ${counts.join(", ")}`}>
      {counts.map((n, i) => (
        <span key={i} style={{ height: n ? 4 + (n / max) * 22 : 2, background: n ? (i === 7 ? color : `color-mix(in srgb, ${color} 45%, transparent)`) : "var(--border-strong)", animationDelay: `${delay + i * 40}ms` }} />
      ))}
    </span>
  );
}

function Card({ s, min, selected, index, onPick, escrows, now }: { s: SellerInfo; min: number; selected: boolean; index: number; onPick: () => void; escrows: EscrowRow[]; now: number | null }) {
  const mine = escrows.filter((e) => e.seller.toLowerCase() === s.wallet.toLowerCase());
  const reviews = useReviews(s.agentId);
  const kind = kindOf(s, min);
  const color = scoreColor(s.score, min);
  const dim = kind === "cut" ? 0.55 : 1;
  const chip = kind === "cut" ? "var(--blocked)" : kind === "new" ? "var(--text-2)" : kind === "allowed" ? "var(--refund)" : "var(--ok)";
  return (
    <>
    <button type="button" onClick={onPick} className={`seller-row mob-only ${kind}`} style={{ animationDelay: `${index * 80}ms` }}>
      <span className="seller-row-inner">
        <span style={{ display: "flex", opacity: dim }}><Ring score={s.score} color={color} size={56} stroke={6} delay={200 + index * 110} /></span>
        <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, opacity: dim }}>
            <span className="ellipsis" style={{ fontSize: 14.5, fontWeight: 600 }}>{s.name}</span>
            <span className="mono" style={{ fontSize: 11.5, color: "var(--muted)", flex: "0 0 auto" }}>{paths(s).split(" · ").slice(0, 2).join(" · ")}</span>
          </span>
          <History reviews={reviews} delay={300 + index * 90} />
          <span style={{ display: "flex", alignItems: "flex-end", gap: 10, opacity: dim }}>
            <Weeks escrows={mine} now={now} color={color} delay={350 + index * 90} />
            <span style={{ fontSize: 11.5, color: "var(--muted)" }}><b className="mono" style={{ color: "var(--text)" }}>{mine.length}</b> payment{mine.length === 1 ? "" : "s"}</span>
          </span>
          <span className="state-chip" style={{ "--c": chip, alignSelf: "flex-start", fontSize: 11 } as React.CSSProperties}>{kind === "cut" && "⊘ "}{kind === "new" ? "New · starts at 50" : STATE[kind]}</span>
        </span>
        <span style={{ display: "flex", color: "var(--faint)" }}><Icon name="arrow-right" size={16} stroke={2} /></span>
      </span>
    </button>
    <button type="button" aria-pressed={selected} onClick={onPick} className={`seller-card web-only ${kind}`} style={{ animationDelay: `${index * 80}ms` }}>
      <span style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, width: "100%", opacity: dim }}>
        <span style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
          <span className="seller-tile">{s.name.charAt(0).toUpperCase()}</span>
          <span style={{ minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 15, fontWeight: 600, letterSpacing: "-0.01em" }}>{s.name}</span>
            <span className="mono" style={{ display: "block", fontSize: 11.5, color: "var(--muted)", marginTop: 2 }}>{shortAddr(s.wallet)}</span>
          </span>
        </span>
        <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, flex: "0 0 auto" }}>
          <Ring score={s.score} color={color} size={72} delay={250 + index * 120} />
          {kind === "cut" && <span className="cut-tag">⊘ Cut off</span>}
        </span>
      </span>
      <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", opacity: dim }}>
        <span className="mono service">{paths(s)} · {price(s)} each</span>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>{s.reviews} review{s.reviews === 1 ? "" : "s"}</span>
      </span>
      <span style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, width: "100%", opacity: dim }}>
        <Weeks escrows={mine} now={now} color={color} delay={300 + index * 90} />
        <span style={{ fontSize: 12, color: "var(--muted)" }}><b className="mono" style={{ color: "var(--text)", fontWeight: 600 }}>{mine.length}</b> payment{mine.length === 1 ? "" : "s"}</span>
      </span>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", width: "100%", paddingTop: 14, borderTop: "1px solid var(--divider)" }}>
        <History reviews={reviews} delay={400 + index * 90} />
        <span className="state-chip" style={{ "--c": chip } as React.CSSProperties}>{STATE[kind]}</span>
      </span>
      {kind === "new" && <span style={{ fontSize: 11.5, color: "var(--muted)", marginTop: -6 }}>No reviews yet — starts at 50.</span>}
      {kind === "cut" && <span style={{ fontSize: 11.5, color: "var(--blocked-note)", marginTop: -6 }}>Score is below {min}. The vault refuses every payment (SellerReputationTooLow).</span>}
    </button>
    </>
  );
}

function Chart({ values, score, min, color }: { values: number[]; score: number; min: number; color: string }) {
  const trend = [50, ...values.map((_, i) => scoreAfter(values.slice(0, i + 1)))];
  const y = (v: number) => 110 - v * 0.95;
  const points = trend.map((v, i) => [trend.length === 1 ? 0 : (i / (trend.length - 1)) * 300, y(v)]);
  if (trend.length === 1) points.push([300, y(50)]);
  const line = points.map(([x, py], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${py.toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  const delta = score - 50;
  return (
    <div style={{ padding: "18px 20px 6px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--muted)", marginBottom: 8 }}>
        <span>Score over time</span>
        <span style={{ color: delta > 0 ? "var(--ok)" : delta < 0 ? "var(--blocked)" : "var(--muted)" }}>{values.length === 0 ? "No change yet" : `${delta > 0 ? "+" : ""}${delta} since its first review`}</span>
      </div>
      <svg viewBox="0 0 300 120" width="100%" height="128" role="img" aria-label="Score history chart" preserveAspectRatio="none" style={{ display: "block" }}>
        <defs><linearGradient id="score-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: color }} stopOpacity=".28" /><stop offset="1" style={{ stopColor: color }} stopOpacity="0" /></linearGradient></defs>
        <path d="M0 30 H300 M0 60 H300 M0 90 H300" style={{ stroke: "var(--divider)" }} />
        <path d={`M0 ${y(min)} H300`} style={{ stroke: "var(--blocked)" }} strokeOpacity=".6" strokeDasharray="4 4" />
        <text x="296" y={y(min) - 5} textAnchor="end" className="mono" fontSize="9" style={{ fill: "var(--blocked)" }} fillOpacity=".8">cut-off {min}</text>
        <path d={`${line} L${last[0]} 120 L0 120 Z`} fill="url(#score-area)" style={{ animation: "fade .8s ease both" }} />
        <path d={line} fill="none" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" pathLength="1" strokeDasharray="1" style={{ stroke: color, animation: "draw 1.2s var(--ease-out) both" }} />
        <circle cx={last[0]} cy={last[1]} r="4" strokeWidth="2" style={{ fill: color, stroke: "var(--surface)" }} />
      </svg>
    </div>
  );
}

function Detail({ s, min, escrows }: { s: SellerInfo; min: number; escrows: EscrowRow[] }) {
  const reviews = useReviews(s.agentId);
  const now = useNow();
  const color = scoreColor(s.score, min);
  const settled = escrows.filter((e) => e.seller.toLowerCase() === s.wallet.toLowerCase() && e.status !== "open" && e.status !== "delivered");
  return (
    <aside className="panel seller-detail web-only">
      <div style={{ padding: "20px 20px 0", display: "flex", alignItems: "center", gap: 12 }}>
        <span className="seller-tile">{s.name.charAt(0).toUpperCase()}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 600 }}>{s.name}</div>
          <div style={{ fontSize: 11.5, color: "var(--muted)" }}>ERC-8004 identity{s.agentId ? ` #${s.agentId}` : ""} · <span className="mono" style={{ color: "var(--text-2)" }}>{shortAddr(s.wallet)}</span></div>
        </div>
        <span className="mono" style={{ fontSize: 22, fontWeight: 600, color }}>{s.score}</span>
      </div>
      <Chart values={(reviews ?? []).map((r) => r.value)} score={s.score} min={min} color={color} />
      <div style={{ padding: "6px 20px 8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>Reviews</span>
        <span style={{ fontSize: 11.5, color: "var(--muted)" }}>{s.reviews} total</span>
      </div>
      <div>
        {settled.map((e, i) => {
          const tag = TAGS[e.status === "refunded" ? "refunded" : e.status === "rejected" ? "rejected" : "delivered"];
          let path = "";
          try { path = e.resource ? new URL(e.resource).pathname : ""; } catch { /* no path */ }
          return (
            <div key={e.id} className="review-row" style={{ animationDelay: `${i * 60}ms` }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: tag.color }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12.5 }}>{tag.text}</div>
                <div className="mono" style={{ fontSize: 11, color: "var(--faint)" }}>Escrow #{e.id}{path && ` · ${path}`}{now ? ` · ${timeLabel(e.createdAt, now)}` : ""}</div>
              </div>
              <span className="mono" style={{ fontSize: 12, color: "var(--text-2)" }}><Amt v={BigInt(e.amount)} /></span>
            </div>
          );
        })}
        {settled.length === 0 && <div style={{ padding: "11px 20px", fontSize: 12.5, color: "var(--muted)" }}>No settled escrows from your agent yet.</div>}
      </div>
      <div style={{ padding: "14px 20px 18px" }}>
        <Link href={`/app/escrows#${s.wallet}`} className="outline-link">Open escrows for this seller<Icon name="arrow-right" size={13} stroke={2} /></Link>
      </div>
    </aside>
  );
}

export function SellersScreen() {
  const sellers = useSellers();
  const escrows = useEscrows();
  const now = useNow();
  const { vault } = useVaultState();
  const [filter, setFilter] = useState<"all" | "trusted" | "new" | "cut">("all");
  const [picked, setPicked] = useState<string>();
  const [sheet, setSheet] = useState(false);
  const min = vault?.minSellerScore;

  const list = sellers.data ?? [];
  const shown = min === undefined ? [] : list.filter((s) => filter === "all" || kindOf(s, min) === filter);
  const selected = shown.find((s) => s.wallet === picked) ?? shown[0];
  const totalReviews = sellers.data ? list.reduce((n, s) => n + s.reviews, 0) : "—";
  const count = (k: "all" | Kind) => (min === undefined ? "" : list.filter((s) => k === "all" || kindOf(s, min) === k).length);

  return (
    <div className="content">
      <p className="mob-only" style={{ margin: 0, padding: "0 2px", fontSize: 12.5, color: "var(--muted)", lineHeight: 1.5 }}>Scores come only from settled escrows. Under {min ?? "—"} means cut off.</p>
      <div className="web-only">
        <section style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "stretch", animation: "fade .5s ease both" }}>
          <div style={{ flex: "2 1 460px", minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ color: "var(--accent)", display: "flex" }}><Icon name="sellers" size={22} /></span>
              <h2 style={{ margin: 0, fontSize: 26, fontWeight: 600, letterSpacing: "-0.03em" }}>Seller reputation</h2>
            </div>
            <p style={{ margin: 0, fontSize: 14, color: "var(--muted)", lineHeight: 1.6, maxWidth: 560 }}>
              Scores come only from real, settled escrows. Sellers under <span className="mono" style={{ color: "var(--text)" }}>{min ?? "—"}</span> are cut off automatically — the vault refuses to pay them, no matter what the agent is told. Score = (sum of reviews + 150) ÷ (reviews + 3), so a new seller starts at 50.
            </p>
          </div>
          <div style={{ flex: "1 1 300px", minWidth: 0, display: "flex", gap: 12 }}>
            <div className="stat-box">
              <span style={{ fontSize: 12, color: "var(--muted)" }}>Minimum score</span>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
                <span className="mono big">{min ?? "—"}</span>
                <Link href="/app/rules" style={{ fontSize: 12 }}>Edit</Link>
              </div>
              <div className="score-bar">{min !== undefined && <span style={{ left: `${min}%` }} />}</div>
            </div>
            <div className="stat-box">
              <span style={{ fontSize: 12, color: "var(--muted)" }}>Reviews on-chain</span>
              <span className="mono big">{totalReviews}</span>
              <span style={{ fontSize: 11.5, color: "var(--faint)" }}>ERC-8004-style registry</span>
            </div>
          </div>
        </section>
      </div>

      <div className="web-only">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div role="tablist" className="tabs">
            {([["all", "All sellers"], ["trusted", "Trusted"], ["new", "New"], ["cut", "Cut off"]] as const).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)}>{label}<span className="mono">{sellers.data ? count(id) : ""}</span></button>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 11.5, color: "var(--muted)" }}>
            {[["var(--ok)", "Delivered"], ["var(--refund)", "Refunded"], ["var(--blocked)", "Rejected"]].map(([c, l]) => (
              <span key={l} style={{ display: "flex", alignItems: "center", gap: 6 }}><i style={{ width: 8, height: 8, borderRadius: "50%", background: c }} />{l}</span>
            ))}
          </div>
        </div>
      </div>

      {!sellers.data && sellers.isError ? (
        <ErrorCard title="Can’t reach the agent service" text="Seller cards come from the agent. Scores on-chain are not affected." details={sellers.error.message} onRetry={() => void sellers.refetch()} />
      ) : !sellers.data || min === undefined ? <section className="panel"><SkeletonRows rows={3} /></section> : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
          <div className="seller-grid">
            {shown.map((s, i) => <Card key={s.wallet} s={s} min={min} index={i} escrows={escrows.data ?? []} now={now} selected={selected?.wallet === s.wallet} onPick={() => { setPicked(s.wallet); setSheet(true); }} />)}
            {shown.length === 0 && <div className="none-box">{list.length === 0 ? "No sellers are online." : "No sellers in this group right now. A seller with no reviews starts at 50."}</div>}
          </div>
          {selected && <Detail key={selected.wallet} s={selected} min={min} escrows={escrows.data ?? []} />}
        </div>
      )}

      {sheet && selected && min !== undefined && (
        <Sheet label="Seller details" onClose={() => setSheet(false)}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <Ring score={selected.score} color={scoreColor(selected.score, min)} size={64} stroke={6} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 17, fontWeight: 600 }}>{selected.name}</div>
              <div className="mono" style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 2 }}>{shortAddr(selected.wallet)} · ERC-8004 identity</div>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8, marginTop: 18 }}>
            <div className="mini-box"><span>Reviews</span><b className="mono">{selected.reviews}</b></div>
            <div className="mini-box"><span>Per call</span><b className="mono">{price(selected)}</b></div>
            <div className="mini-box"><span>Status</span><b style={{ fontSize: 13 }}>{kindOf(selected, min) === "cut" ? "Cut off" : STATE[kindOf(selected, min)]}</b></div>
          </div>
          <div style={{ fontSize: 12.5, color: kindOf(selected, min) === "cut" ? "var(--blocked-note)" : "var(--muted)", lineHeight: 1.5, marginTop: 14 }}>
            {kindOf(selected, min) === "cut" ? `The score is under ${min}, so the vault refuses every payment (SellerReputationTooLow).`
              : selected.reviews === 0 ? "No reviews yet, so the score starts at 50."
              : "Payments go through escrow and release on delivery."}
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
            <button type="button" className="sheet-btn" onClick={() => setSheet(false)}>Close</button>
            <Link className="sheet-btn solid accent" href={`/app/escrows#${selected.wallet}`}>See all reviews</Link>
          </div>
        </Sheet>
      )}
    </div>
  );
}
