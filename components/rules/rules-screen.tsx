"use client";
import { Latch } from "@/components/latch";
import { useState } from "react";
import Link from "next/link";
import { usePublicClient } from "wagmi";
import { Icon } from "@/components/icon";
import { MobileTop } from "@/components/mobile";
import { ErrorCard, SkeletonRows, scoreColor, Amt } from "@/components/ui";
import { CopyChip } from "@/components/copy-button";
import { custosVaultAbi } from "@/lib/abi";
import { VAULT } from "@/lib/chain";
import { CHAIN_ID } from "@/lib/env";
import { fmtUSD8 } from "@/lib/format";
import { useNow, useSellers, useWallet } from "@/lib/hooks";
import { parseSigned, sortAddresses, type MandateFile, type SignedMandate } from "@/lib/mandate-file";
import { duration, shortAddr, txUrl } from "@/lib/ui";
import { useVaultActions, useVaultState } from "@/lib/vault";
import type { Address, Hex } from "viem";

type Vault = NonNullable<ReturnType<typeof useVaultState>["vault"]>;

const CLI = "./pq/custos-pq sign --key pq/keys/owner.pq.json --mandate mandate.json --out mandate.signed.json";
const LABELS = ["Limits", "Sellers", "Expiry", "Sign & save"];
const SCORES = [25, 35, 50, 60, 70];
const PP_STEP = BigInt(250_000);
const DAY_STEP = BigInt(500_000);
const PRESETS: [big: string, small: string, days: number][] = [["24 h", "Short test run", 1], ["7 days", "Recommended", 7], ["30 days", "Long-running agent", 30]];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const plusDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** Expiry dates are always shown in UTC, so the panel, summary and chain agree. */
const fmtDate = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
/** Calendar days picked in the UI are local dates. */
const fmtDay = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function Stepper({ step, done, go }: { step: number; done: boolean; go: (i: number) => void }) {
  return (
    <div className="stepper">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        {LABELS.map((label, i) => {
          const state = done || i < step ? "done" : i === step ? "current" : "next";
          return (
            <button key={label} type="button" className={state} aria-current={state === "current" ? "step" : undefined} onClick={() => go(i)}>
              <span className="num mono">{state === "done" ? "✓" : i + 1}</span><span className="label">{label}</span>
            </button>
          );
        })}
      </div>
      <div className="progress"><i style={{ width: `${done ? 100 : (step + 1) * 25}%` }} /></div>
    </div>
  );
}

function Amount({ label, value, hint, lower, raise }: { label: string; value: bigint; hint: string; lower: () => void; raise: () => void }) {
  return (
    <div className="amount-box">
      <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{label}</div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}>
        <button type="button" aria-label={`Lower ${label.toLowerCase()}`} onClick={lower}>−</button>
        <span className="mono value"><Amt v={value} /></span>
        <button type="button" aria-label={`Raise ${label.toLowerCase()}`} onClick={raise}>+</button>
      </div>
      <div className="web-only" style={{ fontSize: 11.5, color: "var(--faint)", textAlign: "center", marginTop: 8 }}>{hint}</div>
    </div>
  );
}

function Calendar({ today, chosen, month, setMonth, pick }: { today: Date; chosen: Date; month: number; setMonth: (m: number) => void; pick: (d: Date) => void }) {
  const first = new Date(today.getFullYear(), today.getMonth() + month, 1);
  const lead = (first.getDay() + 6) % 7;
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const min = plusDays(today, 1), max = plusDays(today, 90);
  return (
    <div className="calendar">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 0 12px" }}>
        <button type="button" className="month-btn" aria-label="Previous month" disabled={month === 0} onClick={() => setMonth(month - 1)}><Icon name="arrow-left" size={14} stroke={2.2} /></button>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{first.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</span>
        <button type="button" className="month-btn" aria-label="Next month" disabled={month === 3} onClick={() => setMonth(month + 1)}><Icon name="arrow-right" size={14} stroke={2.2} /></button>
      </div>
      <div className="days">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((w) => <span key={w}>{w}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length }, (_, i) => {
          const d = new Date(first.getFullYear(), first.getMonth(), i + 1);
          const selected = d.getTime() === chosen.getTime();
          return (
            <button key={i} type="button" className={`mono${selected ? " selected" : ""}${d.getTime() === today.getTime() ? " today" : ""}`} disabled={d < min || d > max}
              aria-label={fmtDay(d)} aria-pressed={selected} onClick={() => pick(d)}>{i + 1}</button>
          );
        })}
      </div>
      <div style={{ marginTop: 12, fontSize: 11.5, color: "var(--faint)", textAlign: "center" }}>Earliest: tomorrow · latest: 90 days</div>
    </div>
  );
}

function Wizard({ v, now }: { v: Vault; now: number }) {
  const sellers = useSellers();
  const wallet = useWallet();
  const actions = useVaultActions();
  const client = usePublicClient({ chainId: CHAIN_ID });
  const today = startOfDay(new Date(now));

  // Starting values come from the vault. A vault with no rules yet starts from the smallest steps.
  const [step, setStep] = useState(0);
  const [pp, setPp] = useState(() => (v.maxPerPayment > BigInt(0) ? v.maxPerPayment : PP_STEP));
  const [daily, setDaily] = useState(() => (v.maxPerDay > BigInt(0) ? v.maxPerDay : DAY_STEP));
  const [mode, setMode] = useState<"score" | "list">(v.listMode ? "list" : "score");
  const [minScore, setMinScore] = useState(v.minSellerScore);
  const [picked, setPicked] = useState<Address[]>([]);
  const [preset, setPreset] = useState(1);
  const [custom, setCustom] = useState<number>();
  const [calOpen, setCalOpen] = useState(false);
  const [month, setMonth] = useState(0);

  const [draft, setDraft] = useState<MandateFile>();
  const [signed, setSigned] = useState<SignedMandate>();
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState<{ hash: Hex; nonce: string }>();

  const chosen = custom ? new Date(custom) : plusDays(today, PRESETS[preset][2]);
  // End of the chosen calendar day in UTC (23:59:59 UTC).
  const expiry = Math.floor(Date.UTC(chosen.getFullYear(), chosen.getMonth(), chosen.getDate()) / 1000) + 86_399;
  const nonce = v.nonce + BigInt(1);
  const sellerList = mode === "list" ? sortAddresses(picked) : [];
  const file: MandateFile = { chainId: String(CHAIN_ID), vault: VAULT, agent: v.agent, token: v.token, maxPerPayment: String(pp), maxPerDay: String(daily), expiry, minSellerScore: minScore, sellers: sellerList, nonce: String(nonce) };
  const listEmpty = mode === "list" && picked.length === 0;

  /** Any change to the rules makes an already downloaded or uploaded file stale. */
  const change = <T,>(setter: (x: T) => void) => (x: T) => { setter(x); setDraft(undefined); setSigned(undefined); setError(undefined); };
  const stage = signed ? 2 : draft ? 1 : 0;
  const shown = signed?.mandate ?? draft ?? file;
  const allowed = sellers.data?.filter((s) => s.score >= minScore).length;
  const nameOf = (a: string) => sellers.data?.find((s) => s.wallet.toLowerCase() === a.toLowerCase())?.name ?? shortAddr(a);

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "mandate.json" }).click();
    URL.revokeObjectURL(url);
    setDraft(file);
    setSigned(undefined);
    setError(undefined);
  };

  const upload = async (picked: File | undefined) => {
    if (!picked || !client) return;
    setError(undefined);
    setSigned(undefined);
    setBusy("Checking hash…");
    try {
      const s = parseSigned(await picked.text(), { chainId: CHAIN_ID, vault: VAULT, agent: v.agent, token: v.token, nonce: v.nonce });
      const m = s.mandate;
      const hash = await client.readContract({
        address: VAULT, abi: custosVaultAbi, functionName: "mandateHashFor",
        args: [{ maxPerPayment: BigInt(m.maxPerPayment), maxPerDay: BigInt(m.maxPerDay), expiry: BigInt(m.expiry), minSellerScore: m.minSellerScore, nonce: BigInt(m.nonce) }, m.sellers],
      });
      if (hash.toLowerCase() !== s.mandateHash.toLowerCase()) throw new Error("The hash in this file does not match what the vault computes for these rules. Nothing was saved.");
      setSigned(s);
    } catch (e) {
      setError((e as Error).message.split("\n")[0]);
    } finally {
      setBusy(undefined);
    }
  };

  const save = async () => {
    if (!signed) return;
    const m = signed.mandate;
    const hash = await actions.setMandate({
      params: { maxPerPayment: BigInt(m.maxPerPayment), maxPerDay: BigInt(m.maxPerDay), expiry: BigInt(m.expiry), minSellerScore: m.minSellerScore, nonce: BigInt(m.nonce) },
      sellers: m.sellers, publicKey: signed.pqPublicKey, signature: signed.pqSignature,
    });
    if (hash) setSaved({ hash, nonce: m.nonce });
  };

  const newKey = signed && v.nonce > BigInt(0) && signed.pqPublicKeyHash.toLowerCase() !== v.pqKeyHash.toLowerCase();
  const saveBlocker = !wallet.connected ? "Connect the owner wallet to save." : wallet.wrongNetwork ? "Switch network to save." : !wallet.isOwner ? "Only the owner can do this." : null;
  const actionLabel = busy ?? (actions.pending === "wallet" ? "Confirm in your wallet…" : actions.pending === "chain" ? "Waiting for the network…" : ["Download rules to sign", "Upload signed rules", "Save on Aevum"][stage]);

  const summary: [string, string][] = [
    ["Per-payment cap", `${fmtUSD8(BigInt(shown.maxPerPayment))} tUSD8`],
    ["Daily cap", `${fmtUSD8(BigInt(shown.maxPerDay))} tUSD8`],
    ["Sellers", shown.sellers.length ? `${shown.sellers.length} listed · score ≥ ${shown.minSellerScore}` : `Score ≥ ${shown.minSellerScore}`],
    ["Expires", fmtDate(new Date(shown.expiry * 1000))],
    ["Nonce", `${shown.nonce}${v.nonce > BigInt(0) ? ` (replaces nonce ${v.nonce})` : ""}`],
  ];
  const stages = [
    ["Download mandate.json", "The site builds the file from your choices."],
    ["Sign it on your computer", "Your post-quantum key never leaves your machine."],
    ["Upload mandate.signed.json", "The site checks its hash against mandateHashFor() on the vault."],
    ["Save on Aevum", "Your owner wallet sends setMandate(…)."],
  ];

  const primary = saved ? (
    <Link href="/app" className="wiz-next" style={{ flex: 1 }}>Back to vault</Link>
  ) : stage === 1 ? (
    <label className={`wiz-sign${busy ? " busy" : ""}`}>
      <input type="file" accept=".json,application/json" className="sr-only-label" disabled={!!busy} onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
      <span className="shine" /><Latch size={17} progress={1} color="currentColor" cut="transparent" label="" /><span style={{ position: "relative" }}>{actionLabel}</span>
    </label>
  ) : (
    <button type="button" className={`wiz-sign${actions.pending ? " busy" : ""}`} disabled={listEmpty || !!actions.pending || (stage === 2 && !!saveBlocker)} onClick={() => (stage === 0 ? download() : void save())}>
      <span className="shine" /><Latch size={17} progress={1} color="currentColor" cut="transparent" label="" /><span style={{ position: "relative" }}>{actionLabel}</span>
    </button>
  );

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
      <section className="wizard">
        <Stepper step={step} done={!!saved} go={(i) => !saved && !busy && setStep(i)} />
        <div className="wiz-body">
          {step === 0 && !saved && (
            <div className="wiz-step">
              <h3>Set spending limits</h3>
              <p>The contract refuses anything above these numbers — even if the agent is tricked.</p>
              <div className="two">
                <Amount label="Per-payment cap" value={pp} hint="tUSD8 · steps of 0.25" lower={() => change(setPp)(pp > PP_STEP * BigInt(2) ? pp - PP_STEP : PP_STEP)} raise={() => change(setPp)(pp + PP_STEP < daily ? pp + PP_STEP : daily)} />
                <Amount label="Daily cap" value={daily} hint="tUSD8 · steps of 0.50" lower={() => change(setDaily)(daily - DAY_STEP > pp ? daily - DAY_STEP : pp)} raise={() => change(setDaily)(daily + DAY_STEP)} />
              </div>
              <div className="wiz-note">Your agent can spend at most <b className="mono"><Amt v={daily} /> tUSD8</b> per day, and <b className="mono"><Amt v={pp} /></b> per payment.</div>
            </div>
          )}

          {step === 1 && !saved && (
            <div className="wiz-step">
              <h3>Who can your agent pay?</h3>
              <p>Use reputation, or pick sellers by hand.</p>
              <div className="two">
                {([["score", "By reputation", `Any seller with score ≥ ${minScore}`], ["list", "Only these sellers", "A fixed allow-list"]] as const).map(([id, title, sub]) => (
                  <button key={id} type="button" className="choice" aria-pressed={mode === id} onClick={() => change(setMode)(id)}>
                    <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}><b style={{ fontSize: 14 }}>{title}</b><span className="radio" /></span>
                    <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 6 }}>{sub}</span>
                  </button>
                ))}
              </div>
              <div className="amount-box" style={{ marginTop: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: "var(--muted)" }}><span>Minimum score</span><span className="mono" style={{ fontSize: 18, color: "var(--text)", fontWeight: 600 }}>{minScore}</span></div>
                <div style={{ display: "flex", gap: 6, marginTop: 14 }}>
                  {[...new Set([...SCORES, v.minSellerScore])].filter((s) => s > 0).sort((a, b) => a - b).map((s) => (
                    <button key={s} type="button" className="score-chip mono" aria-pressed={minScore === s} onClick={() => change(setMinScore)(s)}>{s}</button>
                  ))}
                </div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 12 }}>
                  {mode === "list" ? `A seller must be on this list and at or above ${minScore}.` : sellers.data ? `${allowed} of ${sellers.data.length} known sellers pass today. A seller with no reviews starts at 50.` : "A seller with no reviews starts at 50."}
                </div>
              </div>
              {mode === "list" && (
                <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 8 }}>
                  {sellers.data?.map((s) => {
                    const on = picked.includes(s.wallet);
                    return (
                      <button key={s.wallet} type="button" className="pick" aria-pressed={on} onClick={() => change(setPicked)(on ? picked.filter((a) => a !== s.wallet) : [...picked, s.wallet])}>
                        <span className="box">{on && "✓"}</span>
                        <span style={{ flex: 1, fontSize: 13.5, fontWeight: 500 }}>{s.name}</span>
                        <span style={{ fontSize: 11.5, color: "var(--blocked-hi)" }}>{on && s.score < minScore ? `On the list, but under ${minScore} — still refused` : ""}</span>
                        <span className="mono" style={{ fontSize: 12, color: scoreColor(s.score, minScore) }}>{s.score}</span>
                      </button>
                    );
                  })}
                  {!sellers.data && <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{sellers.isError ? "The agent service is offline, so sellers can’t be listed. Use “By reputation”, or try again later." : "Loading sellers…"}</div>}
                  {listEmpty && sellers.data && <div style={{ fontSize: 12.5, color: "var(--refund)" }}>Pick at least one seller. An empty list means any seller.</div>}
                </div>
              )}
            </div>
          )}

          {step === 2 && !saved && (
            <div className="wiz-step">
              <h3>When should these rules expire?</h3>
              <p>After this, the agent can’t pay anyone until you sign new rules.</p>
              <div className="three">
                {PRESETS.map(([big, small], i) => (
                  <button key={big} type="button" className="choice" aria-pressed={!custom && preset === i} onClick={() => { change(setPreset)(i); setCustom(undefined); }}>
                    <span className="mono" style={{ display: "block", fontSize: 22, fontWeight: 600 }}>{big}</span>
                    <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 4 }}>{small}</span>
                  </button>
                ))}
              </div>
              <div className="date-box">
                <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 10px 10px 16px" }}>
                  <Icon name="calendar" stroke={1.7} />
                  <span style={{ flex: 1, fontSize: 13.5 }}>Expires on <b>{fmtDay(chosen)}</b></span>
                  <button type="button" className="cal-toggle" aria-expanded={calOpen} onClick={() => setCalOpen(!calOpen)}>{calOpen ? "Close" : "Pick a date"}</button>
                </div>
                {calOpen && <Calendar today={today} chosen={chosen} month={month} setMonth={setMonth} pick={(d) => { change(setCustom)(d.getTime()); setCalOpen(false); }} />}
              </div>
            </div>
          )}

          {step === 3 && !saved && (
            <div className="wiz-step">
              <h3>Sign and save your rules</h3>
              <p>Your post-quantum key stays on your computer. You sign the file there, then your owner wallet saves it on Aevum. The agent checks this ML-DSA-65 signature before every payment.</p>
              <div className="two">
                <div className="summary">
                  {summary.map(([k, val]) => <div key={k}><span>{k}</span><b>{val}</b></div>)}
                  <div style={{ fontSize: 12, color: "var(--faint)" }}>{saveBlocker ?? <>Saving needs the owner wallet · <span className="mono" style={{ color: "var(--text-2)" }}>{shortAddr(wallet.address!)}</span> connected</>}</div>
                </div>
                <div className="json web-only">
                  <div><span className="mono">mandate.json</span><span>preview</span></div>
                  <pre className="scroll-keep">{JSON.stringify(shown, null, 2)}</pre>
                </div>
              </div>
              <ol className="stages">
                {stages.map(([title, sub], i) => {
                  const done = [stage >= 1, stage >= 2, stage >= 2, false][i];
                  const current = !done && [stage === 0, stage === 1, stage === 1, stage === 2][i];
                  return (
                    <li key={title} className={done ? "done" : current ? "current" : ""}>
                      <span className="mark mono">{done ? "✓" : i + 1}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{title}</div>
                        <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>{sub}</div>
                        {i === 1 && stage >= 1 && (
                          <div className="cli">
                            <code className="mono">{CLI}</code>
                            <CopyChip value={CLI} label="command" className="copy-chip boxed">Copy</CopyChip>
                          </div>
                        )}
                        {i === 1 && stage >= 1 && <div style={{ fontSize: 11.5, color: "var(--faint)", marginTop: 6 }}>Run it in the custos-backend folder, with mandate.json copied there.</div>}
                        {i === 2 && signed && <div className="match">✓ <span className="mono">mandate.signed.json</span><span style={{ color: "var(--muted)" }}>hash matches mandateHashFor()</span></div>}
                      </div>
                    </li>
                  );
                })}
              </ol>
              {newKey && <div role="alert" className="wiz-warn">This file was signed with a different post-quantum key than the vault has now. The agent only accepts the key it trusts (TRUSTED_PQ_PUBKEY_HASH), so it would stop paying until that is updated.</div>}
              {error && <div role="alert" className="run-error">{error}</div>}
              {stage === 1 && <button type="button" className="link" style={{ marginTop: 10 }} onClick={download}>Download mandate.json again</button>}
              <div className="web-only" style={{ marginTop: 18 }}>{primary}</div>
            </div>
          )}

          {saved && (
            <div className="wiz-done">
              <div className="seal">
                <span style={{ display: "flex", animation: "clunk .5s .2s var(--ease-out) both" }}><Latch size={44} progress={1} color="currentColor" cut="transparent" label="Rules locked in" /></span>
              </div>
              <h3>Rules signed and saved on Aevum</h3>
              <p>Nonce {saved.nonce} is active. The agent checks its ML-DSA-65 signature before every payment.</p>
              <a className="mono tx" href={txUrl(saved.hash)} target="_blank" rel="noreferrer">setMandate · tx {shortAddr(saved.hash)}</a>
              <Link href="/app" className="web-only" style={{ marginTop: 22, fontSize: 13.5 }}>Back to vault →</Link>
            </div>
          )}
        </div>

        {!saved && (
          <div className="wiz-nav web-only">
            <button type="button" className="wiz-back" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
            {step < 3 && <button type="button" className="wiz-next" onClick={() => setStep(step + 1)}>Continue<Icon name="arrow-right" size={13} stroke={2.2} /></button>}
          </div>
        )}
      </section>

      <aside className="can-do web-only">
        <b>What your agent can do</b>
        <ul className="yes">
          <li>Pay up to <b className="mono"><Amt v={BigInt(shown.maxPerPayment)} /></b> at a time</li>
          <li>Spend up to <b className="mono"><Amt v={BigInt(shown.maxPerDay)} /></b> per day</li>
          <li>{shown.sellers.length === 0 ? (mode === "list" && !signed ? "Pay no sellers yet" : `Pay any seller with score ≥ ${shown.minSellerScore}`) : `Pay only ${shown.sellers.map(nameOf).join(", ")}, and only while their score is ≥ ${shown.minSellerScore}`}</li>
          <li>Until {fmtDate(new Date(shown.expiry * 1000))} (UTC)</li>
        </ul>
        <hr />
        <b>What it can never do</b>
        <ul className="no"><li>Pay without escrow</li><li>Change its own rules</li><li>Pay while the vault is frozen</li></ul>
      </aside>

      <div className="wiz-sticky mob-only">
        <div style={{ display: "flex", gap: 10 }}>
          {!saved && <button type="button" className="wiz-back square" aria-label="Back" disabled={step === 0} onClick={() => setStep(step - 1)}><Icon name="arrow-left" stroke={2} /></button>}
          {saved || step === 3 ? primary : <button type="button" className="wiz-next" style={{ flex: 1 }} onClick={() => setStep(step + 1)}>Next</button>}
        </div>
      </div>
    </div>
  );
}

export function RulesScreen() {
  const chain = useVaultState();
  const now = useNow();
  const v = chain.vault;
  const rules = v && now
    ? v.hasRules
      ? `${fmtUSD8(v.maxPerPayment)} per payment · ${fmtUSD8(v.maxPerDay)} per day · ${v.listMode ? "listed sellers" : "sellers"} with score ≥ ${v.minSellerScore} · ${v.expiry * 1000 > now ? `expires in ${duration(v.expiry - now / 1000)}` : "expired"}`
      : "No active rules. The agent cannot pay anyone."
    : "Reading from the vault…";
  return (
    <>
      <div className="mob-only"><MobileTop title="Rules" sub={v ? `Current: nonce ${v.nonce}` : undefined} /></div>
      <div className="content">
        <section className="current-rules web-only">
          <span className="icon"><Latch size={20} progress={1} color="var(--accent)" cut="transparent" label="" /></span>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600 }}>Current rules{v ? ` · nonce ${v.nonce}` : ""} <span style={{ fontWeight: 400, color: "var(--muted)" }}>· read from the vault</span></div>
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>{rules}</div>
          </div>
          <span className="mono vault-tag">vault {shortAddr(VAULT)}</span>
        </section>
        {v && now ? <Wizard v={v} now={now} /> : chain.isError
          ? <ErrorCard title="Can’t read your vault" text="The network isn’t answering. Your rules are not affected." details={chain.error?.message} onRetry={() => void chain.refetch()} />
          : <section className="panel"><SkeletonRows rows={4} /></section>}
      </div>
    </>
  );
}
