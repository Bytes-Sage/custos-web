"use client";
import { useEffect, useRef, useState } from "react";
import { useConnect, useConnectors } from "wagmi";
import { Icon } from "@/components/icon";
import { useWallet } from "@/lib/hooks";
import { CHAIN_ID } from "@/lib/env";
import { NETWORK_LABEL } from "@/lib/chain";
import { shortAddr } from "@/lib/ui";
import { useVaultActions } from "@/lib/vault";

/** Press and hold for about 750 ms (mouse, touch or keyboard), then `done` runs. */
function useHold(done: () => void, enabled: boolean) {
  const [progress, setProgress] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const stop = () => { clearInterval(timer.current); timer.current = undefined; setProgress(0); };
  const start = () => {
    if (!enabled || timer.current) return;
    let p = 0;
    timer.current = setInterval(() => {
      p += 4;
      if (p >= 100) { stop(); done(); } else setProgress(p);
    }, 30);
  };
  useEffect(() => () => clearInterval(timer.current), []);
  return {
    progress,
    handlers: {
      onPointerDown: start, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop,
      onKeyDown: (e: React.KeyboardEvent) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); } },
      onKeyUp: stop, onBlur: stop,
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    },
  };
}

function useFreeze() {
  const wallet = useWallet();
  const actions = useVaultActions();
  const connectors = useConnectors();
  const connect = useConnect();
  const ready = wallet.isOwner && !wallet.wrongNetwork && !actions.pending;
  const hold = useHold(actions.freeze, ready);
  const blocker = !wallet.connected ? "Connect the owner wallet to freeze."
    : wallet.wrongNetwork ? `Switch to ${NETWORK_LABEL} (${CHAIN_ID}) first.`
    : !wallet.isOwner ? "Only the owner can do this." : null;
  const busy = actions.pending === "wallet" ? "Confirm in your wallet…" : actions.pending === "chain" ? "Waiting for the network…" : null;
  const connectNow = () => { if (!wallet.connected && connectors[0]) connect.mutate({ connector: connectors[0], chainId: CHAIN_ID }); };
  return { wallet, actions, hold, ready, blocker, busy, connectNow };
}

const Snow = () => <path d="M32 21v22M22.5 26.5l19 11M41.5 26.5l-19 11" />;

export function FreezeCard({ frozen }: { frozen: boolean }) {
  const { wallet, actions, hold, ready, blocker, busy, connectNow } = useFreeze();
  const viewer = wallet.connected && !wallet.isOwner;
  const text = busy ?? blocker ?? (hold.progress > 0 ? "Keep holding… then confirm in your wallet" : "Press and hold to stop all agent payments. Your wallet will ask you to confirm.");
  return (
    <section className={`freeze-card${frozen ? " frozen" : ""}`}>
      {frozen ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, fontWeight: 600, color: "var(--frozen)" }}><Icon name="freeze" stroke={1.8} />Vault frozen</div>
          <div style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.5 }}>The agent cannot pay anyone. Escrows already open still settle or refund.</div>
          <button type="button" className="unfreeze" disabled={!ready} onClick={actions.unfreeze} title="Calls unfreeze() on the vault contract">{busy ?? "Unfreeze vault"}</button>
          {!busy && <div style={{ fontSize: 11.5, color: "var(--faint)" }}>Your wallet will ask you to confirm.</div>}
          {blocker && <div style={{ fontSize: 12, color: "var(--muted)" }}>{wallet.connected ? blocker : "Connect the owner wallet to unfreeze."} {!wallet.connected && <button type="button" className="link" onClick={connectNow}>Connect</button>}</div>}
        </div>
      ) : viewer ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <button type="button" disabled aria-disabled="true" title="Only the owner can do this" className="owner-only"><Icon name="lock" size={14} stroke={1.9} />Hold to freeze</button>
          <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>Only the owner can do this.{wallet.owner && ` Connect ${shortAddr(wallet.owner)} to make changes.`}</div>
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <button type="button" className="hold-btn" aria-label="Hold to freeze vault" onClick={connectNow} {...hold.handlers}>
            <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor">
              <circle cx="32" cy="32" r="26" strokeWidth="3" strokeOpacity=".2" />
              <circle cx="32" cy="32" r="26" strokeWidth="3" strokeLinecap="round" strokeDasharray="163.4" strokeDashoffset={163.4 * (1 - hold.progress / 100)} transform="rotate(-90 32 32)" opacity={hold.progress ? 1 : 0} />
              <g strokeWidth="2" strokeLinecap="round"><Snow /></g>
            </svg>
          </button>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>Freeze vault</div>
            <div style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.5, marginTop: 3 }}>{text}</div>
          </div>
        </div>
      )}
    </section>
  );
}

/** Mobile: round button floating above the tab bar. */
export function FloatingFreeze({ frozen }: { frozen: boolean }) {
  const { wallet, actions, hold, ready, blocker, busy, connectNow } = useFreeze();
  const [tapped, setTapped] = useState(false);
  const note = busy ?? (hold.progress > 0 ? "Keep holding to freeze" : tapped ? blocker : null);
  const tap = () => {
    connectNow();
    setTapped(true);
    setTimeout(() => setTapped(false), 2500);
  };
  return (
    <div className="float-freeze">
      {note && <span className="float-note">{note}</span>}
      {frozen ? (
        <button type="button" className="float-unfreeze" onClick={() => (ready ? actions.unfreeze() : tap())}>Unfreeze vault</button>
      ) : (
        <button type="button" className="float-hold" aria-label="Hold to freeze vault" aria-disabled={wallet.connected && !wallet.isOwner} onClick={tap} {...hold.handlers}>
          <svg width="60" height="60" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor">
            <circle cx="32" cy="32" r="27" strokeWidth="3" strokeLinecap="round" strokeDasharray="169.6" strokeDashoffset={169.6 * (1 - hold.progress / 100)} transform="rotate(-90 32 32)" opacity={hold.progress ? 1 : 0} />
            <g strokeWidth="2.2" strokeLinecap="round"><Snow /></g>
          </svg>
        </button>
      )}
    </div>
  );
}
