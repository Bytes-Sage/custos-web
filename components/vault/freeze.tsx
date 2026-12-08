"use client";
import { useEffect, useRef, useState } from "react";
import { useConnect, useConnectors } from "wagmi";
import { Latch } from "@/components/latch";
import { useWallet } from "@/lib/hooks";
import { CHAIN_ID } from "@/lib/env";
import { NETWORK_LABEL } from "@/lib/chain";
import { shortAddr } from "@/lib/ui";
import { useVaultActions } from "@/lib/vault";

const HOLD_MS = 1500;
const SPRING_MS = 260;

/** Press and hold (mouse, touch, Space or Enter). `progress` runs 0→1 over 1.5 s, then `done` fires.
 *  Let go early and it springs back to 0. */
export function useHold(done: (reset: () => void) => void, enabled: boolean) {
  const [progress, setProgress] = useState(0);
  const raf = useRef<number>(undefined);
  const value = useRef(0);
  const holding = useRef(false);
  const doneRef = useRef(done);
  useEffect(() => { doneRef.current = done; });

  const set = (p: number) => { value.current = p; setProgress(p); };
  const cancel = () => { if (raf.current) cancelAnimationFrame(raf.current); raf.current = undefined; };
  /** Back to 0 at once (after the transaction finishes). */
  const reset = () => { cancel(); holding.current = false; set(0); };

  const start = () => {
    if (!enabled || holding.current) return;
    holding.current = true;
    cancel();
    const from = value.current;
    const t0 = performance.now() - from * HOLD_MS;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / HOLD_MS);
      if (p >= 1) { holding.current = false; set(1); raf.current = undefined; doneRef.current(reset); return; }
      set(p);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  const stop = () => {
    if (!holding.current) return;
    holding.current = false;
    cancel();
    const from = value.current;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / SPRING_MS);
      set(from * (1 - (1 - (1 - k) ** 3)));
      raf.current = k < 1 ? requestAnimationFrame(tick) : undefined;
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancel(), []);

  return {
    progress,
    reset,
    handlers: {
      onPointerDown: start, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop,
      onKeyDown: (e: React.KeyboardEvent) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); } },
      onKeyUp: stop, onBlur: stop,
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    },
  };
}

/** Latch props for a hold in progress: freezing closes the ring, unfreezing opens it back up. */
export function latchFor(frozen: boolean, p: number) {
  return frozen ? (p > 0 ? { progress: 1 - p, color: "var(--frozen)" } : { frozen: true }) : { progress: p };
}

type Outcome = null | "done" | "failed";

/** Shared freeze/unfreeze state for the Vault hero pill and the mobile floating button. */
export function useFreeze(frozen: boolean) {
  const wallet = useWallet();
  const actions = useVaultActions();
  const connectors = useConnectors();
  const connect = useConnect();
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [outcomeFor, setOutcomeFor] = useState<boolean>(frozen);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const ready = wallet.isOwner && !wallet.wrongNetwork && !actions.pending;
  const fire = async (reset: () => void) => {
    const hash = await (frozen ? actions.unfreeze() : actions.freeze());
    reset();
    setOutcomeFor(frozen);
    setOutcome(hash ? "done" : "failed");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOutcome(null), hash ? 3000 : 6000);
  };
  const hold = useHold((reset) => void fire(reset), ready);

  const blocker = !wallet.connected ? `Connect the owner wallet to ${frozen ? "unfreeze" : "freeze"}.`
    : wallet.wrongNetwork ? `Switch to ${NETWORK_LABEL} (${CHAIN_ID}) first.`
    : !wallet.isOwner ? `Only the owner can ${frozen ? "unfreeze" : "freeze"}.${wallet.owner ? ` Connect ${shortAddr(wallet.owner)}.` : ""}` : null;

  const label = actions.pending === "wallet" ? "Waiting for wallet…"
    : actions.pending === "chain" ? "Sending…"
    : outcome === "done" ? (outcomeFor ? "Unfrozen ✓" : "Frozen ✓")
    : outcome === "failed" ? "Failed: try again"
    : hold.progress > 0 ? "Keep holding…"
    : frozen ? "Hold to unfreeze" : "Hold to freeze";

  const connectNow = () => { if (!wallet.connected && connectors[0]) connect.mutate({ connector: connectors[0], chainId: CHAIN_ID }); };
  return { wallet, actions, hold, ready, blocker, label, outcome, connectNow };
}

export type FreezeState = ReturnType<typeof useFreeze>;

/** The wide "Hold to freeze" pill under the hero latch. */
export function HoldPill({ f, frozen }: { f: FreezeState; frozen: boolean }) {
  const { hold, ready, blocker, label, outcome, actions, wallet, connectNow } = f;
  const busy = !!actions.pending;
  const note = outcome === "failed" && actions.error ? actions.error
    : busy ? "Confirm in your wallet, then wait for the network."
    : blocker ?? (frozen ? "Only the owner wallet can unfreeze." : "Stops every agent payment. Your wallet asks you to confirm.");
  return (
    <div className="hold-wrap">
      <button
        type="button"
        className={`hold-pill${frozen ? " frozen" : ""}${outcome === "failed" ? " failed" : ""}${busy ? " busy" : ""}`}
        aria-label={frozen ? "Hold to unfreeze vault" : "Hold to freeze vault"}
        aria-disabled={!ready}
        disabled={busy}
        style={{ "--p": hold.progress } as React.CSSProperties}
        {...(ready ? hold.handlers : {})}
      >
        <span className="hold-fill" aria-hidden="true" />
        <span className="hold-text">{label}</span>
      </button>
      <p className="hold-note" role="status" aria-live="polite">
        {note}{" "}
        {!wallet.connected && <button type="button" className="link" onClick={connectNow}>Connect</button>}
      </p>
    </div>
  );
}

/** Mobile: round latch button floating above the tab bar. Hold to freeze or unfreeze. */
export function FloatingFreeze({ frozen }: { frozen: boolean }) {
  const f = useFreeze(frozen);
  const { hold, ready, blocker, label, connectNow, actions, outcome } = f;
  const [tapped, setTapped] = useState(false);
  const note = actions.pending || outcome || hold.progress > 0 ? label : tapped ? blocker : null;
  const tap = () => {
    if (ready) return;
    connectNow();
    setTapped(true);
    setTimeout(() => setTapped(false), 2500);
  };
  return (
    <div className="float-freeze">
      {note && <span className="float-note" role="status">{note}</span>}
      <button type="button" className={`float-hold${frozen ? " frozen" : ""}`} aria-label={frozen ? "Hold to unfreeze vault" : "Hold to freeze vault"}
        aria-disabled={!ready} onClick={tap} {...(ready ? hold.handlers : {})}>
        <Latch size={34} {...latchFor(frozen, hold.progress)} cut="var(--surface)" label={frozen ? "Vault frozen" : "Vault active"} />
      </button>
    </div>
  );
}
