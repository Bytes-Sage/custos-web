"use client";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { MobileTop } from "@/components/mobile";
import { listState } from "@/components/page-state";
import { Sheet } from "@/components/sheet";
import { Avatar, GROUP_COLOR, StatusChip, tint, Amt } from "@/components/ui";
import { fmtUSD8 } from "@/lib/format";
import { useNow, usePayments } from "@/lib/hooks";
import { isSameDay, timeLabel, type Payment, type PaymentGroup } from "@/lib/payments";
import { txUrl } from "@/lib/ui";
import { Hashes, RuleBox, Timeline } from "./details";

const TABS: [id: "all" | PaymentGroup, label: string][] = [["all", "All"], ["released", "Released"], ["escrow", "Escrow"], ["refunded", "Refunded"], ["blocked", "Blocked"]];
const RANGES = { "7": "Last 7 days", today: "Today", "30": "Last 30 days" } as const;
type Range = keyof typeof RANGES;
const DAY = 86_400_000;

const inRange = (p: Payment, range: Range, now: number) =>
  range === "today" ? isSameDay(p.ts, now) : now - p.ts <= Number(range) * DAY;

function exportCsv(rows: Payment[]) {
  // Cells that start like a formula are prefixed so a spreadsheet never runs seller text.
  const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const lines = [["time", "seller", "address", "amount_tUSD8", "status", "note", "escrow_id", "rule", "tx_hash", "receipt_hash"],
    ...rows.map((p) => [new Date(p.ts).toISOString(), p.name, p.seller, fmtUSD8(p.amount), p.label, p.note, p.escrowId ?? "", p.rule ?? "", p.txHash ?? "", p.receiptHash ?? ""])];
  const url = URL.createObjectURL(new Blob([lines.map((l) => l.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "custos-activity.csv" });
  a.click();
  URL.revokeObjectURL(url);
}

const amountColor = (p: Payment) => (p.group === "blocked" ? "var(--blocked-hi)" : "var(--text)");
const toWhen = (p: Payment, now: number) => (isSameDay(p.ts, now) ? `${timeLabel(p.ts, now)} today` : timeLabel(p.ts, now));

function Drawer({ p, now, close }: { p: Payment; now: number; close: () => void }) {
  const color = GROUP_COLOR[p.group];
  return (
    <aside aria-label="Payment details" className="drawer web-only" style={{ "--c": color, borderColor: p.group === "blocked" ? "color-mix(in srgb, var(--blocked) 27%, transparent)" : undefined } as React.CSSProperties}>
      <div className="drawer-head">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span className="drawer-chip">{p.label}</span>
          <button type="button" className="drawer-close" aria-label="Close details" onClick={close}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 12 }}>
          <span className="mono" style={{ fontSize: 34, fontWeight: 600, letterSpacing: "-0.03em", color: amountColor(p) }}><Amt v={p.amount} /></span>
          <span style={{ fontSize: 13, color: "var(--muted)" }}>tUSD8</span>
        </div>
        <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>to <span style={{ color: "var(--text)" }}>{p.name}</span> · {toWhen(p, now)}</div>
      </div>
      {p.group === "blocked" && <div style={{ margin: "16px 20px 0" }}><RuleBox p={p} /></div>}
      <dl style={{ margin: 0, padding: "8px 20px 0" }}>
        <div className="dl-row"><dt>Agent reason</dt><dd>“{p.reason ?? p.note}”</dd></div>
        {p.group === "blocked" && <div className="dl-row"><dt>What happened</dt><dd>{p.note}</dd></div>}
        <div className="dl-row"><dt>Escrow ID</dt><dd className="mono">{p.escrowId ? `#${p.escrowId}` : "None — the vault refused before any escrow opened"}</dd></div>
      </dl>
      <div style={{ padding: "16px 20px 4px", fontSize: 12, color: "var(--muted)" }}>Status</div>
      <div style={{ padding: "6px 20px 4px" }}><Timeline p={p} now={now} /></div>
      <div style={{ padding: "6px 20px 0" }}><Hashes p={p} /></div>
      <div style={{ padding: "16px 20px 20px" }}>
        {p.txHash && <a href={txUrl(p.txHash)} target="_blank" rel="noreferrer" className="outline-link">View on Aevum explorer<Icon name="external" size={12} stroke={2} /></a>}
      </div>
    </aside>
  );
}

export function ActivityScreen() {
  const { payments, loaded, error, retry } = usePayments();
  const now = useNow();
  const [filter, setFilter] = useState<(typeof TABS)[number][0]>("all");
  const [seller, setSeller] = useState("all");
  const [range, setRange] = useState<Range>("7");
  const [query, setQuery] = useState("");
  // undefined = nothing chosen yet (web shows the newest blocked payment), null = closed.
  const [openKey, setOpenKey] = useState<string | null>();
  const [sheetKey, setSheetKey] = useState<string>();

  const ranged = now ? payments.filter((p) => inRange(p, range, now)) : [];
  const q = query.trim().toLowerCase();
  const rows = ranged.filter((p) =>
    (filter === "all" || p.group === filter) &&
    (seller === "all" || p.seller === seller) &&
    (!q || `${p.name} ${p.seller} ${p.note} ${p.reason ?? ""} #${p.escrowId ?? ""}`.toLowerCase().includes(q)));
  const open = openKey === null ? undefined : payments.find((p) => p.key === openKey) ?? (openKey === undefined ? rows.find((p) => p.group === "blocked") ?? rows[0] : undefined);
  const sheet = payments.find((p) => p.key === sheetKey);
  const sellerOptions = [...new Map(payments.map((p) => [p.seller, p.name])).entries()];
  const state = listState({ loaded, error, retry, count: payments.length });
  const count = (id: string) => ranged.filter((p) => id === "all" || p.group === id).length;
  const noMatch = (
    <div className="empty" style={{ gap: 8 }}>
      <span style={{ color: "var(--faint)" }}><Icon name="search" size={32} /></span>
      <div style={{ fontSize: 14, fontWeight: 600 }}>No matches</div>
      <div style={{ fontSize: 12.5, color: "var(--muted)" }}>Try another search or clear the filters.</div>
    </div>
  );

  return (
    <>
      <div className="mob-only">
        <MobileTop title="Activity" sub={loaded ? `${RANGES[range]} · ${ranged.length} payment${ranged.length === 1 ? "" : "s"}` : RANGES[range]} />
        <div className="m-chips">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
              <i style={{ background: id === "all" ? "var(--text)" : GROUP_COLOR[id] }} />{label}<span className="mono">{loaded ? count(id) : ""}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="content" style={{ gap: 18 }}>
        <div className="web-only">
          <div className="page-head">
            <div><h2>Activity</h2><p>Every payment your agent tried — paid, held, refunded or stopped.</p></div>
            <button type="button" className="ghost-btn" disabled={!rows.length} onClick={() => exportCsv(rows)}><Icon name="export" size={15} stroke={1.8} />Export CSV</button>
          </div>
        </div>
        <div className="web-only">
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <label className="field" style={{ flex: "1 1 280px", gap: 10, padding: "0 14px" }}>
              <span style={{ color: "var(--muted)", display: "flex" }}><Icon name="search" size={16} stroke={1.8} /></span>
              <span className="sr-only-label">Search activity</span>
              <input type="search" placeholder="Search seller, reason or escrow ID" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <div role="tablist" className="tabs" style={{ borderRadius: 12 }}>
              {TABS.map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)}>
                  <i style={{ width: 6, height: 6, borderRadius: "50%", background: id === "all" ? "var(--text)" : GROUP_COLOR[id] }} />{label}
                </button>
              ))}
            </div>
            <label className="field">Seller
              <select value={seller} onChange={(e) => setSeller(e.target.value)}>
                <option value="all">All</option>
                {sellerOptions.map(([address, name]) => <option key={address} value={address}>{name}</option>)}
              </select>
            </label>
            <label className="field">Date
              <select value={range} onChange={(e) => setRange(e.target.value as Range)}>
                {Object.entries(RANGES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className="web-only">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
            <section className="panel" style={{ flex: "999 1 560px" }}>
              <div className="cols act-cols"><span style={{ paddingLeft: 2 }}>Time</span><span>Seller · reason</span><span style={{ textAlign: "right" }}>Amount</span><span>Status</span></div>
              {state ?? (rows.length === 0 ? noMatch : (
                <div className="scroll-keep">
                  {now && rows.map((p, i) => (
                    <button key={p.key} type="button" aria-pressed={open?.key === p.key} onClick={() => setOpenKey(p.key)}
                      className={`select-row act-cols ${p.group}`} style={{ animationDelay: `${Math.min(i, 12) * 45}ms` }}>
                      <span className="rail" style={tint(p.group)}>
                        <span className="mono">{timeLabel(p.ts, now)}</span>
                        <i className="rail-dot" aria-hidden="true" />
                      </span>
                      <span style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                        <span className="avatar mini" style={tint(p.group)}>{p.initial}<span className="avatar-dot" /></span>
                        <span style={{ minWidth: 0 }}>
                          <span style={{ display: "block", fontSize: 13.5, fontWeight: 500 }}>{p.name}</span>
                          <span className="feed-note">{railNote(p)}</span>
                        </span>
                      </span>
                      <span className="mono feed-amount"><Amt v={p.amount} /> <span style={{ fontSize: 11, color: "var(--faint)" }}>tUSD8</span></span>
                      <span style={{ justifySelf: "start" }}><StatusChip group={p.group} label={p.label} /></span>
                    </button>
                  ))}
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 20px", fontSize: 12, color: "var(--faint)" }}>
                <span>{loaded ? `${rows.length} of ${payments.length} payments` : ""}</span><span>Newest first</span>
              </div>
            </section>
            {open && now && <Drawer key={open.key} p={open} now={now} close={() => setOpenKey(null)} />}
          </div>
        </div>

        <div className="mob-only">
          {state ?? (rows.length === 0 ? noMatch : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {now && rows.map((p, i) => (
                <button key={p.key} type="button" onClick={() => setSheetKey(p.key)} className={`feed-card as-button${p.group === "blocked" ? " blocked" : ""}`} style={{ animationDelay: `${Math.min(i, 12) * 45}ms` }}>
                  <Avatar initial={p.initial} group={p.group} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 14, fontWeight: 500 }}>{p.name}</span>
                    <span className="feed-note" style={{ marginTop: 2, color: p.group === "refunded" ? "var(--refund)" : undefined }}>{railNote(p)}</span>
                    <span className="mono" style={{ display: "block", fontSize: 11.5, marginTop: 4, color: amountColor(p) }}><Amt v={p.amount} /> tUSD8 · {timeLabel(p.ts, now)}</span>
                  </span>
                  <StatusChip group={p.group} label={p.label} />
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      {sheet && now && (
        <Sheet label="Payment details" onClose={() => setSheetKey(undefined)}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <StatusChip group={sheet.group} label={sheet.label} />
            <span className="mono" style={{ fontSize: 12, color: "var(--muted)" }}>{sheet.escrowId ? `Escrow #${sheet.escrowId}` : "No escrow"}</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 12 }}>
            <span className="mono" style={{ fontSize: 34, fontWeight: 600, letterSpacing: "-0.03em", color: amountColor(sheet) }}><Amt v={sheet.amount} /></span>
            <span style={{ fontSize: 13, color: "var(--muted)" }}>tUSD8</span>
          </div>
          <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 3 }}>to <span style={{ color: "var(--text)" }}>{sheet.name}</span> · {toWhen(sheet, now)}</div>
          <div style={{ fontSize: 12.5, color: "var(--text-2)", marginTop: 10, lineHeight: 1.5 }}>“{sheet.note}”</div>
          {sheet.group === "blocked" && <div style={{ marginTop: 14 }}><RuleBox p={sheet} /></div>}
          <div style={{ marginTop: 18 }}><Timeline p={sheet} now={now} /></div>
          <div style={{ marginTop: 6 }}><Hashes p={sheet} /></div>
          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button type="button" className="sheet-btn" onClick={() => setSheetKey(undefined)}>Close</button>
            {sheet.txHash && <a className="sheet-btn solid" href={txUrl(sheet.txHash)} target="_blank" rel="noreferrer">View on explorer</a>}
          </div>
        </Sheet>
      )}
    </>
  );
}

/** Row sub-line: who says so. Blocked attempts come from the agent; refunds are automatic. */
function railNote(p: { group: string; note: string }) {
  if (p.group === "blocked") return `Reported by agent · ${p.note}`;
  if (p.group === "refunded") return `Auto-refund · ${p.note}`;
  return p.note;
}
