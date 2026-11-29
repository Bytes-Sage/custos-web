"use client";
import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { Avatar, ErrorCard, SkeletonRows, StatusChip, scoreColor, tint } from "@/components/ui";
import { fmtUSD8 } from "@/lib/format";
import { timeLabel, type Payment, type PaymentGroup } from "@/lib/payments";
import { useStream } from "@/lib/stream";
import { txUrl } from "@/lib/ui";
import type { VaultScreenData } from "./data";

const TABS: [id: "all" | PaymentGroup, label: string][] = [["all", "All"], ["released", "Released"], ["escrow", "Escrow"], ["refunded", "Refunded"], ["blocked", "Blocked"]];
const ROWS = 8;

export function Streaming() {
  const { connected } = useStream();
  return (
    <span className={`streaming${connected ? "" : " off"}`}><i />{connected ? "Streaming" : "Reconnecting"}</span>
  );
}

/** Loading, offline and empty states shared by the web and mobile feeds. Returns null when there is data. */
export function FeedState({ data }: { data: VaultScreenData }) {
  const { activity, escrows, payments, loaded } = data;
  const error = activity.error ?? escrows.error;
  if (!loaded && error) {
    return (
      <div style={{ padding: 16 }}>
        <ErrorCard title="Can’t reach the agent service" text="Your money is safe in the vault. Activity appears again as soon as the agent is back." details={error.message}
          onRetry={() => { void activity.refetch(); void escrows.refetch(); }} />
      </div>
    );
  }
  if (!loaded) return <SkeletonRows />;
  if (payments.length === 0) {
    return (
      <div className="empty">
        <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-0.02em" }}>Your agent hasn’t paid anyone yet</div>
        <div style={{ fontSize: 13.5, color: "var(--muted)" }}>Run a task to see Custos in action.</div>
        <Link href="/app/run" className="empty-action"><Icon name="run-agent" size={14} />Run a task</Link>
      </div>
    );
  }
  return null;
}

function Row({ p, now, index }: { p: Payment; now: number; index: number }) {
  const blocked = p.group === "blocked";
  return (
    <div className={`feed-row${blocked ? " blocked" : ""}`} style={{ animationDelay: `${index * 70}ms` }}>
      <span className="mono" style={{ fontSize: 11.5, color: "var(--faint)" }}>{timeLabel(p.ts, now)}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
        <Avatar initial={p.initial} group={p.group} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13.5, fontWeight: 500 }}>{p.name}</div>
          <div className="feed-note" title={p.note}>{p.note}</div>
        </div>
      </div>
      <span className="mono feed-amount">{fmtUSD8(p.amount)} <span style={{ color: "var(--faint)", fontSize: 11 }}>tUSD8</span></span>
      <span style={{ justifySelf: "start" }}><StatusChip group={p.group} label={p.label} /></span>
      {p.txHash ? (
        <a href={txUrl(p.txHash)} target="_blank" rel="noreferrer" aria-label="Open in explorer" className="feed-link"><Icon name="external" size={14} stroke={1.8} /></a>
      ) : <span />}
    </div>
  );
}

export function Feed({ data }: { data: VaultScreenData }) {
  const [filter, setFilter] = useState<(typeof TABS)[number][0]>("all");
  const { payments, now, loaded } = data;
  const shown = payments.filter((p) => filter === "all" || p.group === filter).slice(0, ROWS);
  const state = FeedState({ data });
  return (
    <section className="feed">
      <div className="feed-head">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <h2>Live activity</h2>
          <Streaming />
        </div>
        <div role="tablist" className="tabs">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)}>
              {label}<span className="mono">{loaded ? payments.filter((p) => id === "all" || p.group === id).length : ""}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="feed-cols"><span>Time</span><span>Seller · reason</span><span style={{ textAlign: "right" }}>Amount</span><span>Status</span><span /></div>
      {state ?? (
        <div className="scroll-keep">
          {now && shown.map((p, i) => <Row key={`${filter}-${p.key}`} p={p} now={now} index={i} />)}
          {shown.length === 0 && <div className="empty" style={{ fontSize: 13, color: "var(--muted)" }}>Nothing in this group yet.</div>}
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "center", padding: 12 }}><Link href="/app/activity" style={{ fontSize: 12.5 }}>View full activity</Link></div>
    </section>
  );
}

export function MobileFeed({ data }: { data: VaultScreenData }) {
  const { payments, now } = data;
  const state = FeedState({ data });
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "6px 2px 0" }}>
        <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 600 }}>Live activity</h2>
        <Streaming />
      </div>
      {state ?? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {now && payments.slice(0, 5).map((p, i) => (
            <Link key={p.key} href="/app/activity" className={`feed-card${p.group === "blocked" ? " blocked" : ""}`} style={{ animationDelay: `${200 + i * 80}ms` }}>
              <Avatar initial={p.initial} group={p.group} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="line"><span className="name">{p.name}</span><span className="mono feed-amount" style={{ fontSize: 12.5 }}>{fmtUSD8(p.amount)}</span></span>
                <span className="line" style={{ marginTop: 3 }}><span className="feed-note" style={{ fontSize: 11.5 }}>{p.note}</span><span style={{ ...tint(p.group), color: "var(--c)", fontSize: 11, fontWeight: 500, flex: "0 0 auto" }}>{p.label}</span></span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

export function ReputationGuard({ data }: { data: VaultScreenData }) {
  const { sellers, v } = data;
  const min = v?.minSellerScore;
  return (
    <section className="rep-card">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <h2>Reputation guard</h2>
        <span className="min-score">Min score <span className="mono">{min ?? "—"}</span></span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 14 }}>
        {sellers.data && min !== undefined ? sellers.data.map((s, i) => {
          const cut = s.score < min;
          const color = scoreColor(s.score, min);
          const reviews = `${s.reviews} review${s.reviews === 1 ? "" : "s"}`;
          const sub = cut ? `Cut off · under ${min}` : s.reviews === 0 ? "New · no reviews yet" : `${reviews} · ${s.score >= 70 ? "Trusted" : "Allowed"}`;
          return (
            <Link key={s.wallet} href="/app/sellers" className="rep-row" style={{ opacity: cut ? 0.55 : 1 }}>
              <svg width="42" height="42" viewBox="0 0 40 40" role="img" aria-label={`Score ${s.score}`} style={{ flex: "0 0 auto" }}>
                <circle cx="20" cy="20" r="16" fill="none" style={{ stroke: "var(--border)" }} strokeWidth="3.5" />
                <circle cx="20" cy="20" r="16" fill="none" style={{ stroke: color, animation: "ring 1.3s var(--ease-out) both", animationDelay: `${300 + i * 120}ms` }}
                  strokeWidth="3.5" strokeLinecap="round" strokeDasharray="100.5" strokeDashoffset={100.5 * (1 - s.score / 100)} transform="rotate(-90 20 20)" />
                <text x="20" y="24" textAnchor="middle" className="mono" fontSize="11.5" fontWeight="600" style={{ fill: "var(--text)" }}>{s.score}</text>
              </svg>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 13, fontWeight: 500 }}>{s.name}</span>
                <span style={{ display: "block", fontSize: 11.5, color: cut ? "var(--blocked)" : "var(--muted)" }}>{sub}</span>
              </span>
              {cut && <span role="img" aria-label="Cut off" style={{ display: "flex", color: "var(--blocked)" }}><Icon name="lock" size={15} stroke={1.8} /></span>}
            </Link>
          );
        }) : sellers.isError ? (
          <ErrorCard title="Sellers unavailable" text="The agent service isn’t answering." details={sellers.error.message} onRetry={() => void sellers.refetch()} />
        ) : <SkeletonRows rows={2} />}
        {sellers.data?.length === 0 && <div style={{ fontSize: 12.5, color: "var(--muted)" }}>No sellers are online.</div>}
      </div>
    </section>
  );
}
