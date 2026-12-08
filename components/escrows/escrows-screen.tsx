"use client";
import { Amt } from "@/components/ui";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useReadContract, useTransactionReceipt } from "wagmi";
import { CopyChip } from "@/components/copy-button";
import { Icon } from "@/components/icon";
import { MobileTop } from "@/components/mobile";
import { listState } from "@/components/page-state";
import { Sheet } from "@/components/sheet";
import { custosReputationAdapterAbi } from "@/lib/abi";
import type { EscrowRow } from "@/lib/api";
import { deployment } from "@/lib/chain";
import { CHAIN_ID } from "@/lib/env";
import { fmtUSD8 } from "@/lib/format";
import { useSecond, usePayments } from "@/lib/hooks";
import { isSameDay, stepTime, timeLabel, type Payment } from "@/lib/payments";
import { shortAddr, txUrl } from "@/lib/ui";

const live = (e: EscrowRow) => e.status === "open" || e.status === "delivered";
const color = (e: EscrowRow) => (live(e) ? "var(--escrow)" : e.status === "confirmed" || e.status === "released" ? "var(--ok)" : "var(--refund)");
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/** Seconds left in the delivery or review window, from the real deadline. */
function secondsLeft(e: EscrowRow, now: number) {
  const end = e.status === "open" ? e.deliverBy : e.reviewEndsAt;
  return end ? Math.max(0, Math.ceil(end - now / 1000)) : 0;
}

function deadline(e: EscrowRow, now: number) {
  if (e.status === "open") return secondsLeft(e, now) ? `${mmss(secondsLeft(e, now))} left` : "Waiting for keeper";
  if (e.status === "delivered") return secondsLeft(e, now) ? `Review ${mmss(secondsLeft(e, now))}` : "Waiting for keeper";
  if (e.status === "refunded") return "Refunded by keeper";
  if (e.status === "rejected") return "Rejected by agent";
  return "Released";
}

/** The seller's score just before and just after the settlement, read at those two blocks. */
function useScoreChange(e: EscrowRow) {
  const receipt = useTransactionReceipt({ hash: e.settleTx ?? undefined, chainId: CHAIN_ID, query: { enabled: !!e.settleTx } });
  const block = receipt.data?.blockNumber;
  const read = (blockNumber?: bigint) => ({
    address: deployment.CustosReputationAdapter as `0x${string}`, abi: custosReputationAdapterAbi, functionName: "scoreOf" as const,
    args: [e.seller] as const, chainId: CHAIN_ID, blockNumber, query: { enabled: blockNumber !== undefined },
  });
  const before = useReadContract(read(block === undefined ? undefined : block - BigInt(1)));
  const after = useReadContract(read(block));
  return before.data !== undefined && after.data !== undefined ? `Score ${before.data} → ${after.data}` : "Recorded on chain";
}

/** Table or Cards, remembered in this browser. */
function useView(): ["table" | "cards", (v: "table" | "cards") => void] {
  const [view, setView] = useState<"table" | "cards">("table");
  useEffect(() => {
    const t = setTimeout(() => { if (localStorage.getItem("custos-escrow-view") === "cards") setView("cards"); }, 0);
    return () => clearTimeout(t);
  }, []);
  return [view, (v) => { setView(v); localStorage.setItem("custos-escrow-view", v); }];
}

/** Card view: amount, seller and a 3-step mini timeline (Opened → Delivered → Paid, or Not delivered → Refunded). */
function EscrowCard({ p, now, index, selected, onPick }: { p: Payment; now: number; index: number; selected: boolean; onPick: () => void }) {
  const e = p.escrow!;
  const refunded = e.status === "refunded";
  const rejected = e.status === "rejected";
  const paid = e.status === "confirmed" || e.status === "released";
  const delivered = e.status !== "open" && !refunded;
  const left = secondsLeft(e, now);
  type Step = { label: string; tone: "done" | "now" | "todo" | "bad" | "warn" };
  const steps: Step[] = [
    { label: "Opened", tone: "done" },
    refunded ? { label: "Not delivered", tone: "bad" } : { label: "Delivered", tone: delivered ? "done" : "now" },
    refunded ? { label: "Refunded", tone: "warn" } : rejected ? { label: "Rejected · refunded", tone: "warn" } : { label: "Paid", tone: paid ? "done" : e.status === "delivered" ? "now" : "todo" },
  ];
  const wait = e.status === "open" ? (left ? `refunds in ${left >= 60 ? `${Math.ceil(left / 60)} min` : `${left} s`}` : "waiting for keeper")
    : e.status === "delivered" ? (left ? `releases in ${left >= 60 ? `${Math.ceil(left / 60)} min` : `${left} s`}` : "waiting for keeper") : null;
  return (
    <button type="button" aria-pressed={selected} onClick={onPick} className="esc-card" style={{ animationDelay: `${Math.min(index, 12) * 50}ms`, "--c": color(e) } as React.CSSProperties}>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span className="mono" style={{ fontSize: 12, color: "var(--muted)" }}>#{p.escrowId} · {timeLabel(p.ts, now)}</span>
        <span className="chip"><i style={{ animation: live(e) ? "blink 1.2s infinite" : undefined }} />{p.label}</span>
      </span>
      <span style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
        <span className="ellipsis" style={{ fontSize: 14, fontWeight: 600 }}>{p.name}{p.path ? <span style={{ color: "var(--muted)", fontWeight: 400 }}> · {p.path}</span> : null}</span>
        <span className="mono" style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.02em" }}><Amt v={p.amount} /></span>
      </span>
      <span className="mini-tl" aria-label={steps.map((st) => st.label).join(", ")}>
        {steps.map((st, i) => (
          <span key={st.label} className={`mini-step ${st.tone}`}>
            <i />{i < steps.length - 1 && <b />}
            <span>{st.label}</span>
          </span>
        ))}
      </span>
      {wait && <span className="mono" style={{ fontSize: 11.5, color: "var(--escrow)" }}>{wait}</span>}
    </button>
  );
}

type Kind = "done" | "good" | "warn" | "bad" | "now" | "todo";
interface Node { title: string; sub: string; time: string; kind: Kind; hash?: string }

function useNodes(p: Payment, now: number): Node[] {
  const e = p.escrow!;
  const score = useScoreChange(e);
  const amount = `${fmtUSD8(p.amount)} tUSD8`;
  const at = (i: number) => stepTime(p.steps[i]?.ts, now);
  const paid: Node = { title: "Paid into escrow", sub: `Agent locked ${amount}`, time: at(0), kind: "done", hash: e.openTx };
  const delivered: Node = { title: "Seller delivered", sub: "Receipt hash posted on-chain", time: at(1), kind: "done", hash: e.receiptHash ?? undefined };
  const todo = (title: string): Node => ({ title, sub: "Waiting", time: "", kind: "todo" });
  if (e.status === "open") return [paid, { title: "Awaiting delivery", sub: `Refund is automatic if nothing arrives in ${deployment.deliveryWindow} s`, time: "Live", kind: "now" }, todo("Agent confirms"), todo("Release to seller"), todo("Reputation update")];
  if (e.status === "delivered") return [paid, delivered, { title: "Agent confirming", sub: `Checking the receipt · ${deployment.reviewWindow} s review window`, time: "Live", kind: "now" }, todo("Release to seller"), todo("Reputation update")];
  if (e.status === "confirmed" || e.status === "released") return [
    paid, delivered,
    e.status === "confirmed" ? { title: "Agent confirmed", sub: "Receipt checked against the data", time: at(2), kind: "done" } : { title: "Review window ended", sub: "No rejection, so anyone could release", time: at(2), kind: "done" },
    { title: "Released to seller", sub: `${amount} sent to ${p.name}`, time: at(2), kind: "done", hash: e.settleTx ?? undefined },
    { title: "Reputation +1 review", sub: score, time: at(2), kind: "good" },
  ];
  return [
    paid,
    e.status === "rejected" ? { title: "Delivery rejected", sub: "The data did not match what was proven on-chain", time: at(1), kind: "warn" } : { title: `No delivery within ${deployment.deliveryWindow} s`, sub: `${p.name} did not prove delivery`, time: at(1), kind: "warn" },
    { title: e.status === "rejected" ? "Refunded to vault" : "Refunded to vault by keeper", sub: `${amount} returned automatically`, time: at(2), kind: "warn", hash: e.settleTx ?? undefined },
    { title: "Seller score dropped", sub: score, time: at(2), kind: "bad" },
  ];
}

const NODE_COLOR: Record<Kind, string> = { done: "var(--accent)", good: "var(--ok)", warn: "var(--refund)", bad: "var(--blocked)", now: "var(--escrow)", todo: "var(--line-bright)" };

function Detail({ p, now }: { p: Payment; now: number }) {
  const e = p.escrow!;
  const nodes = useNodes(p, now);
  const total = e.status === "open" ? deployment.deliveryWindow : deployment.reviewWindow;
  const left = secondsLeft(e, now);
  return (
    <div style={{ "--c": color(e) } as React.CSSProperties}>
      <div className="drawer-head" style={{ padding: "20px 22px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <span className="mono" style={{ fontSize: 12, color: "var(--muted)" }}>Escrow #{e.id}</span>
          <span className="drawer-chip">{p.label}</span>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 10 }}>
          <span className="mono" style={{ fontSize: 36, fontWeight: 600, letterSpacing: "-0.03em" }}><Amt v={p.amount} /></span>
          <span style={{ fontSize: 13, color: "var(--muted)" }}>tUSD8 to {p.name}{p.path ? ` · ${p.path}` : ""}</span>
        </div>
        <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 6 }}>Agent reason: <span style={{ color: "var(--text-2)" }}>“{p.reason}”</span></div>
        {live(e) && (
          <div className="clock">
            <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true" fill="none" style={{ stroke: "var(--escrow)" }}>
              <circle cx="18" cy="18" r="15" strokeWidth="3" strokeOpacity=".2" />
              <circle cx="18" cy="18" r="15" strokeWidth="3" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - Math.min(1, left / total)} transform="rotate(-90 18 18)" style={{ transition: "stroke-dashoffset 1s linear" }} />
            </svg>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{e.status === "open" ? "Delivery" : "Review"} window ({total} s) ends in</div>
              <div className="mono" style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.02em" }}>{mmss(left)}</div>
            </div>
          </div>
        )}
      </div>
      <ol className="nodes">
        {nodes.map((n, i) => {
          const next = nodes[i + 1];
          const solid = n.kind === "done" || n.kind === "good" || n.kind === "warn" || n.kind === "bad";
          return (
            <li key={n.title} style={{ animationDelay: `${i * 90}ms`, "--n": NODE_COLOR[n.kind] } as React.CSSProperties}>
              <div className="node-rail">
                <span className={`node${solid ? " solid" : ""}${n.kind === "now" ? " now" : ""}`}>
                  {(n.kind === "done" || n.kind === "good") && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                  {(n.kind === "warn" || n.kind === "bad") && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true"><path d="M12 7v6M12 17h.01" /></svg>}
                  {n.kind === "now" && <i />}
                </span>
                {next && <em style={{ background: next.kind === "todo" ? "var(--border-strong)" : "var(--n)" }} />}
              </div>
              <div style={{ paddingBottom: 18, opacity: n.kind === "todo" ? 0.45 : 1, minWidth: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600, color: n.kind === "warn" ? "var(--refund)" : n.kind === "bad" ? "var(--blocked-hi)" : undefined }}>{n.title}</span>
                  <span className="mono" style={{ fontSize: 11, color: "var(--faint)" }}>{n.time}</span>
                </div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 3 }}>{n.sub}</div>
                {n.hash && <CopyChip className="copy-chip boxed" value={n.hash} label="hash">{shortAddr(n.hash)}</CopyChip>}
              </div>
            </li>
          );
        })}
      </ol>
      <div style={{ display: "flex", gap: 10, padding: "0 22px 22px" }}>
        <a href={txUrl(e.settleTx ?? e.openTx)} target="_blank" rel="noreferrer" className="outline-link" style={{ flex: 1 }}>View on explorer<Icon name="external" size={12} stroke={2} /></a>
        <Link href="/app/sellers" className="outline-link" style={{ flex: 1, background: "var(--surface-2)" }}>Seller reputation</Link>
      </div>
    </div>
  );
}

function Tile({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="tile">
      <div style={{ fontSize: 11, color: "var(--muted)" }}>{label}</div>
      <div className="mono" style={{ fontSize: 18, fontWeight: 600, marginTop: 2, color: tone }}>{value} <span style={{ fontSize: 11, color: "var(--muted)" }}>tUSD8</span></div>
    </div>
  );
}

export function EscrowsScreen() {
  const { payments, loaded, error, retry } = usePayments();
  const now = useSecond();
  const [picked, setPicked] = useState<string>();
  const [sheet, setSheet] = useState(false);
  const [seller, setSeller] = useState<string>();
  // "/app/escrows#0xabc…" (from a seller card) shows only that seller.
  useEffect(() => {
    const read = () => setSeller(window.location.hash.slice(1).toLowerCase() || undefined);
    const t = setTimeout(read, 0);
    window.addEventListener("hashchange", read);
    return () => { clearTimeout(t); window.removeEventListener("hashchange", read); };
  }, []);

  const all = payments.filter((p) => p.escrow).sort((a, b) => Number(b.escrowId) - Number(a.escrowId));
  const rows = seller ? all.filter((p) => p.seller.toLowerCase() === seller) : all;
  const open = rows.find((p) => p.key === picked) ?? rows.find((p) => live(p.escrow!)) ?? rows[0];
  const sum = (list: Payment[]) => fmtUSD8(list.reduce((s, p) => s + p.amount, BigInt(0)));
  const held = sum(all.filter((p) => live(p.escrow!)));
  const refundedToday = sum(all.filter((p) => p.group === "refunded" && now && isSameDay(p.ts, now)));
  const state = listState({ loaded, error, retry, count: all.length });
  const intro = `Money is held until the seller delivers. Nothing in ${deployment.deliveryWindow} s means an automatic refund; after delivery the agent has ${deployment.reviewWindow} s to confirm.`;
  const choose = (key: string) => { setPicked(key); setSheet(true); };
  const [view, setView] = useView();

  return (
    <>
      <div className="mob-only"><MobileTop title="Escrows" sub={loaded ? `${held} tUSD8 held now` : undefined} /></div>
      <div className="content">
        <div className="web-only">
          <div className="page-head">
            <div><h2>Escrows</h2><p>{intro}</p></div>
            <div style={{ display: "flex", gap: 10 }}>
              <Tile label="Held right now" value={loaded ? held : "—"} tone="var(--escrow)" />
              <Tile label="Refunded today" value={loaded ? refundedToday : "—"} tone="var(--refund)" />
            </div>
          </div>
        </div>
        {seller && <div style={{ fontSize: 12.5, color: "var(--muted)" }}>Showing {shortAddr(seller)} only · <a href="#" onClick={() => setSeller(undefined)}>show all</a></div>}
        {state ? <section className="panel">{state}</section> : (
          <>
            <div className="web-only">
              <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
                <div style={{ flex: "1.25 1 520px", minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }}>
                <div role="tablist" aria-label="Escrow view" className="tabs view-toggle">
                  {(["table", "cards"] as const).map((v) => <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}>{v === "table" ? "Table" : "Cards"}</button>)}
                </div>
                {view === "cards" ? (
                  <div className="esc-grid">
                    {now && rows.map((p, i) => <EscrowCard key={p.key} p={p} now={now} index={i} selected={open?.key === p.key} onPick={() => setPicked(p.key)} />)}
                    {rows.length === 0 && <div className="empty" style={{ color: "var(--muted)", fontSize: 13 }}>No escrows for this seller.</div>}
                  </div>
                ) : (
                <section className="panel">
                  <div className="cols esc-cols"><span>Escrow</span><span>Seller</span><span style={{ textAlign: "right" }}>Amount</span><span>Opened</span><span style={{ textAlign: "center" }}>Status</span></div>
                  <div className="scroll-keep">
                    {now && rows.map((p, i) => (
                      <button key={p.key} type="button" aria-pressed={open?.key === p.key} onClick={() => setPicked(p.key)} className="select-row esc-cols" style={{ animationDelay: `${Math.min(i, 12) * 60}ms`, "--c": color(p.escrow!) } as React.CSSProperties}>
                        <span className="mono" style={{ fontSize: 12, color: "var(--text-2)" }}>#{p.escrowId}</span>
                        <span style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                          <span className="avatar mini">{p.initial}</span>
                          <span className="ellipsis" style={{ fontSize: 13.5, fontWeight: 500 }}>{p.name}{p.path ? ` · ${p.path}` : ""}</span>
                        </span>
                        <span className="mono" style={{ fontSize: 13, textAlign: "right" }}><Amt v={p.amount} /></span>
                        <span className="mono" style={{ fontSize: 12, color: "var(--muted)" }}>{timeLabel(p.ts, now)}</span>
                        <span style={{ display: "flex", flexDirection: "column", gap: 5, alignItems: "center" }}>
                          <span className="chip"><i style={{ animation: live(p.escrow!) ? "blink 1.2s infinite" : undefined }} />{p.label}</span>
                          <span className="mono" style={{ fontSize: 11, color: "var(--faint)" }}>{deadline(p.escrow!, now)}</span>
                        </span>
                      </button>
                    ))}
                    {rows.length === 0 && <div className="empty" style={{ color: "var(--muted)", fontSize: 13 }}>No escrows for this seller.</div>}
                  </div>
                </section>
                )}
                </div>
                <section className="panel" style={{ flex: "1 1 380px" }}>{open && now && <Detail key={open.key} p={open} now={now} />}</section>
              </div>
            </div>
            <div className="mob-only">
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {now && rows.map((p, i) => <EscrowCard key={p.key} p={p} now={now} index={i} selected={false} onPick={() => choose(p.key)} />)}
              </div>
            </div>
          </>
        )}
      </div>
      {sheet && open && now && (
        <Sheet label="Escrow details" onClose={() => setSheet(false)}>
          <div style={{ margin: "0 -20px" }}><Detail p={open} now={now} /></div>
          <button type="button" className="sheet-btn" style={{ width: "100%" }} onClick={() => setSheet(false)}>Close</button>
        </Sheet>
      )}
    </>
  );
}
