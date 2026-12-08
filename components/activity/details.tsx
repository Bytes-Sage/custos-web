import { Latch } from "@/components/latch";
import { CopyChip } from "@/components/copy-button";
import { GROUP_COLOR } from "@/components/ui";
import { fmtUSD8 } from "@/lib/format";
import { stepTime, type Payment } from "@/lib/payments";
import { shortAddr } from "@/lib/ui";

export function RuleBox({ p }: { p: Payment }) {
  return (
    <div className="rule-box">
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600, color: "var(--blocked-hi)" }}><Latch size={15} progress={1} color="currentColor" cut="transparent" label="" />Stopped by a rule</div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.9fr) minmax(0,1fr) minmax(0,1fr)", gap: 8, marginTop: 12 }}>
        <div><span>Rule</span><b style={{ wordBreak: "break-word", fontSize: 12 }}>{p.rule ?? "PQ signature"}</b></div>
        <div><span>Limit</span><b className="mono">{p.limit ?? "—"}</b></div>
        <div><span>Tried</span><b className="mono" style={{ color: "var(--blocked-hi)" }}>{p.tried ?? fmtUSD8(p.amount)}</b></div>
      </div>
    </div>
  );
}

export function Timeline({ p, now }: { p: Payment; now: number }) {
  const state = GROUP_COLOR[p.group];
  const color = { start: "var(--accent)", state, neutral: "var(--muted)" };
  return (
    <ol className="timeline">
      {p.steps.map((s, i) => (
        <li key={s.title}>
          <span className="rail">
            <i style={{ "--c": color[s.tone] } as React.CSSProperties} />
            {i < p.steps.length - 1 && <em />}
          </span>
          <span style={{ fontSize: 13, paddingBottom: 12 }}>{s.title}</span>
          <span className="mono" style={{ fontSize: 11, color: "var(--faint)" }}>{stepTime(s.ts, now)}</span>
        </li>
      ))}
    </ol>
  );
}

export function Hashes({ p }: { p: Payment }) {
  const rows: [string, string][] = [];
  if (p.txHash) rows.push(["Tx hash", p.txHash]);
  if (p.receiptHash) rows.push(["Receipt hash", p.receiptHash]);
  if (!rows.length) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {rows.map(([k, v]) => (
        <div key={k} className="hash-row">
          <span style={{ fontSize: 12, color: "var(--muted)" }}>{k}</span>
          <CopyChip value={v} label={k}>{shortAddr(v)}</CopyChip>
        </div>
      ))}
    </div>
  );
}
