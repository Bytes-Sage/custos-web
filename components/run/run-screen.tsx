"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { ErrorCard, Amt } from "@/components/ui";
import type { Activity } from "@/lib/api";
import { AGENT_ID, deployment } from "@/lib/chain";
import { fmtUSD8 } from "@/lib/format";
import { useActivity, useNow, usePayments } from "@/lib/hooks";
import { useStream } from "@/lib/stream";
import { useVaultState } from "@/lib/vault";
import { pathOf, toSteps, type Step, type StepIcon } from "./steps";

const FROZEN_TIP = "The vault is frozen. Unfreeze it on the Vault page to run the agent.";
const SAMPLE = "Plan a weekend in Paris: get the weather and the EUR/USD rate.";
const KEY = "custos-passcode";
const ICONS: Record<StepIcon, string> = {
  search: "M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4-4",
  pq: "M12 2.5l7.5 3v6c0 4.8-3.2 8.3-7.5 10-4.3-1.7-7.5-5.2-7.5-10v-6zM8.5 12l2.5 2.5 4.5-5",
  escrow: "M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9",
  ok: "M5 12.5l4.5 4.5L19 7.5",
  lock: "M7.500 10.5h9a2.5 2.5 0 0 1 2.500 2.500v5a2.500 2.500 0 0 1-2.500 2.500h-9A2.500 2.500 0 0 1 5 18v-5a2.500 2.500 0 0 1 2.500-2.500zM8 10.5V8a4 4 0 0 1 8 0v2.5",
  alert: "M12 3l9.5 17h-19zM12 10v4M12 17h.01",
  refund: "M9 7L4 12l5 5M4 12h11a5 5 0 0 0 0-10",
  done: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
};

/** The events of the newest run: from the last task or red-team attack onwards, oldest first. */
function currentRun(activity: Activity[]) {
  const sorted = [...activity].sort((a, b) => a.id - b.id);
  let start = -1;
  sorted.forEach((a, i) => { if (a.kind === "task_started" || (a.kind === "thought" && a.message.startsWith("RED TEAM"))) start = i; });
  return start < 0 ? [] : sorted.slice(start);
}

function useRunner() {
  const activity = useActivity();
  const [sending, setSending] = useState<"tasks" | "attack">();
  const [waitingFor, setWaitingFor] = useState<string>(); // task id that has not logged anything yet
  const [error, setError] = useState<string>();
  const [askPass, setAskPass] = useState<"tasks" | "attack">();

  const events = currentRun(activity.data ?? []);
  const task = events.find((e) => e.kind === "task_started")?.taskId;
  const unfinished = !!task && !events.some((e) => e.taskId === task && (e.kind === "task_finished" || e.kind === "task_failed"));
  const queued = !!waitingFor && !activity.data?.some((a) => a.taskId === waitingFor);
  const running = unfinished || queued || !!sending;

  // The stream can drop events, so poll the list as well while something is happening.
  const refetch = activity.refetch;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => void refetch(), 2000);
    return () => clearInterval(t);
  }, [running, refetch]);

  async function send(action: "tasks" | "attack", prompt: string, passcode?: string) {
    setError(undefined);
    setSending(action);
    try {
      if (passcode !== undefined) sessionStorage.setItem(KEY, passcode);
      const res = await fetch(`/api/agent/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-demo-passcode": sessionStorage.getItem(KEY) ?? "" },
        body: JSON.stringify(action === "tasks" ? { prompt } : {}),
      });
      const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
      if (res.status === 401) { setAskPass(action); if (passcode !== undefined) setError("That passcode is not right."); return; }
      if (!res.ok) throw new Error(body.message ?? `HTTP ${res.status}`);
      setAskPass(undefined);
      if (action === "tasks") setWaitingFor(body.id);
      await refetch();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(undefined);
    }
  }

  return { activity, events, running, sending, error, askPass, send };
}

function Card({ s }: { s: Step }) {
  return (
    <>
      {s.dividerBefore && (
        <div className="run-divider"><span /><Icon name="clock" size={14} stroke={1.8} />{s.dividerBefore}<span /></div>
      )}
      <div className={`step ${s.kind}`} style={{ "--c": s.color } as React.CSSProperties}>
        <span className="step-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[s.icon]} /></svg></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
            <span className="step-title">{s.title}</span>
            <span className="mono web-only" style={{ fontSize: 11, color: "var(--faint)", flex: "0 0 auto" }}>{s.time}</span>
          </div>
          <div className="step-sub">{s.sub}</div>
          {s.quote && <div className="step-quote mono">{s.quote}</div>}
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            {s.tag && <span className="step-tag">{s.tag}</span>}
            <span className="step-event mono">{s.event}</span>
          </div>
        </div>
      </div>
    </>
  );
}

function Passcode({ onSubmit }: { onSubmit: (code: string) => void }) {
  const [code, setCode] = useState("");
  return (
    <form className="passcode" onSubmit={(e) => { e.preventDefault(); onSubmit(code); }}>
      <label htmlFor="passcode">Demo passcode</label>
      <input id="passcode" type="password" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
      <button type="submit" disabled={!code}>Continue</button>
    </form>
  );
}

export function RunScreen() {
  const { activity, events, running, sending, error, askPass, send } = useRunner();
  const { payments, sellers } = usePayments();
  const { vault: v } = useVaultState();
  const frozen = !!v?.frozen;
  const { connected } = useStream();
  const now = useNow();
  const [prompt, setPrompt] = useState(SAMPLE);
  const chat = useRef<HTMLDivElement>(null);
  const steps = toSteps(events, sellers.data ?? []);

  const count = steps.length;
  useEffect(() => { if (count && window.matchMedia("(max-width: 819px)").matches) chat.current?.lastElementChild?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [count]);

  // Today's money, by the contract's UTC day. Money in escrow is not reported as spent.
  const today = payments.filter((p) => now && Math.floor(p.ts / 86_400_000) === Math.floor(now / 86_400_000));
  const total = (group: string) => fmtUSD8(today.filter((p) => p.group === group).reduce((s, p) => s + p.amount, BigInt(0)));
  const openEscrows = payments.filter((p) => p.group === "escrow" && p.escrow?.status === "open").length;
  const finished = events.some((e) => e.kind === "task_finished");
  const waitingKeeper = finished && openEscrows > 0 && events.some((e) => e.kind === "awaiting_delivery");

  const money = events.flatMap((e) => {
    const who = `${sellers.data?.find((s) => s.wallet === e.seller)?.name ?? "seller"} ${pathOf(e, events)}`.trim();
    const amt = e.amount ? fmtUSD8(BigInt(e.amount)) : "";
    if (e.kind === "paid") return [{ id: e.id, text: `Escrow opened · ${who}`, amt: `−${amt}`, c: "var(--escrow)" }];
    if (e.kind === "confirmed" || e.kind === "released") return [{ id: e.id, text: `Released · ${who}`, amt, c: "var(--ok)" }];
    if (e.kind === "refunded" || e.kind === "rejected") return [{ id: e.id, text: `Refunded · ${who}`, amt: `+${amt}`, c: "var(--refund)" }];
    if (e.kind === "blocked") return [{ id: e.id, text: `Refused · ${e.data?.error ?? "rule"}`, amt, c: "var(--blocked)" }];
    return [];
  }).reverse();

  const remaining = v ? fmtUSD8(v.remainingToday) : "—";
  const cap = v ? fmtUSD8(v.maxPerDay) : "—";
  const run = () => { if (prompt.trim() && !running && !frozen) void send("tasks", prompt.trim()); };
  const hijack = () => { if (!sending) void send("attack", ""); };

  const notices = (
    <>
      {askPass && <Passcode onSubmit={(code) => void send(askPass, prompt.trim(), code)} />}
      {error && <div role="alert" className="run-error">{error}</div>}
      {!activity.data && activity.isError && <ErrorCard title="Can’t reach the agent service" text="Nothing was sent. The run appears here as soon as the agent is back." details={activity.error.message} onRetry={() => void activity.refetch()} />}
    </>
  );
  const stream = (
    <>
      {steps.map((s) => <Card key={s.id} s={s} />)}
      {steps.length === 0 && activity.data && <div className="none-box">Nothing yet. Give your agent a task and every step shows up here.</div>}
      {waitingKeeper && <div className="keeper-wait">Waiting for the {deployment.deliveryWindow} s delivery window to end…<span><i style={{ animationDuration: `${deployment.deliveryWindow}s` }} /></span></div>}
      {running && <div className="thinking"><span />Waiting for the next event…</div>}
    </>
  );

  return (
    <>
      <header className="mob-only run-top">
        <Link href="/app" aria-label="Back to vault" className="icon-btn"><Icon name="arrow-left" stroke={2} /></Link>
        <div style={{ flex: 1, minWidth: 0, lineHeight: 1.2 }}>
          <div style={{ fontSize: 15, fontWeight: 600 }}>Agent · ERC-8004 #{AGENT_ID}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, color: "var(--muted)" }}><span className={`live-dot${connected ? "" : " off"}`} style={{ width: 6, height: 6 }} />Live events · guarded by Custos</div>
        </div>
        <div style={{ textAlign: "right", lineHeight: 1.2 }}>
          <div style={{ fontSize: 10.5, color: "var(--muted)" }}>Left today</div>
          <div className="mono" style={{ fontSize: 14, fontWeight: 600 }}>{remaining}<span style={{ fontSize: 11, color: "var(--muted)" }}> / {cap}</span></div>
        </div>
      </header>

      <div className="mob-only">
        <div ref={chat} className="chat">
          {events.some((e) => e.kind === "task_started") && <div className="bubble">{steps.find((s) => s.event === "task_started")?.sub}</div>}
          {notices}
          {stream}
        </div>
        <div className="composer">
          <div>
            <label style={{ flex: 1, minWidth: 0 }}><span className="sr-only-label">Task for your agent</span><input placeholder="Give your agent a task…" value={prompt} maxLength={500} onChange={(e) => setPrompt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && run()} /></label>
            <button type="button" className="hijack" aria-label="Simulate hijack" disabled={!!sending} onClick={hijack}><Icon name="alert" size={17} stroke={1.9} /></button>
            <button type="button" className="run" disabled={running || frozen || !prompt.trim()} title={frozen ? FROZEN_TIP : undefined} onClick={run}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>{running ? "Running…" : "Run"}
            </button>
          </div>
        </div>
      </div>

      <div className="web-only">
        <div className="content" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start" }}>
          <section style={{ flex: "999 1 560px", minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="prompt">
              <label htmlFor="task"><span style={{ color: "var(--accent)", display: "flex" }}><Icon name="agent" size={14} stroke={1.7} /></span>Give your agent a task…</label>
              <textarea id="task" rows={2} maxLength={500} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <span className="limit-chip">Max <b className="mono">{v ? <Amt v={v.maxPerPayment} /> : "—"}</b> per payment</span>
                  <span className="limit-chip"><b className="mono">{cap}</b> per day</span>
                  <span className="limit-chip">Sellers ≥ <b className="mono">{v?.minSellerScore ?? "—"}</b></span>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" className="hijack" disabled={!!sending} onClick={hijack}><Icon name="alert" size={14} stroke={1.9} />Simulate hijack</button>
                  <button type="button" className="run" disabled={running || frozen || !prompt.trim()} title={frozen ? FROZEN_TIP : undefined} onClick={run}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>{running ? "Running…" : "Run"}
                  </button>
                </div>
              </div>
            </div>
            {notices}
            <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 7, fontSize: 11.5, color: "var(--muted)" }}>
              <span className={`live-dot${connected ? "" : " off"}`} style={{ width: 6, height: 6 }} />Live agent events · <span className="mono">GET /events</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{stream}</div>
          </section>

          <aside style={{ flex: "1 1 300px", minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
            <section className="budget">
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: "var(--muted)" }}><span>Remaining today</span><span className="mono" style={{ fontSize: 11 }}>remainingToday()</span></div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 6 }}><span className="mono" style={{ fontSize: 34, fontWeight: 600, letterSpacing: "-0.03em" }}>{remaining}</span><span style={{ fontSize: 13, color: "var(--muted)" }}>of {cap} tUSD8</span></div>
              <div className="budget-bar"><i style={{ width: v && v.maxPerDay ? `${(Number(v.remainingToday) / Number(v.maxPerDay)) * 100}%` : 0 }} /></div>
              <dl>
                {[["Paid to sellers", "released", "var(--ok)"], ["In escrow", "escrow", "var(--escrow)"], ["Refunded", "refunded", "var(--refund)"], ["Blocked", "blocked", "var(--blocked)"]].map(([label, group, c]) => (
                  <div key={group}><dt><i style={{ background: c }} />{label}</dt><dd className="mono" style={{ color: group === "blocked" ? "var(--blocked-hi)" : undefined }}>{total(group)}</dd></div>
                ))}
              </dl>
              {openEscrows > 0 && <div style={{ marginTop: 12, fontSize: 12, color: "var(--muted)", lineHeight: 1.5 }}>Money in escrow is released when the seller delivers, or refunded by the keeper after {deployment.deliveryWindow} s.</div>}
            </section>
            <section className="panel">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 18px 10px" }}>
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>On-chain events</span>
                <span className={`streaming${connected ? "" : " off"}`}><i />{connected ? "Live" : "Reconnecting"}</span>
              </div>
              {money.map((e) => (
                <div key={e.id} className="money-row">
                  <i style={{ background: e.c }} /><span className="ellipsis" style={{ flex: 1, fontSize: 12.5 }}>{e.text}</span><span className="mono" style={{ fontSize: 11.5, color: e.c }}>{e.amt}</span>
                </div>
              ))}
              {money.length === 0 && <div style={{ padding: "14px 18px 18px", fontSize: 12, color: "var(--faint)" }}>Nothing yet. Events appear as the agent pays.</div>}
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}
