"use client";
import { useState, useSyncExternalStore } from "react";
import { useConnect, useConnectors, useSwitchChain } from "wagmi";
import { Icon } from "./icon";
import { useWallet } from "@/lib/hooks";
import { CHAIN_ID } from "@/lib/env";
import { NETWORK_LABEL } from "@/lib/chain";
import { shortAddr } from "@/lib/ui";

const noop = () => () => {};
/** False during server render and hydration, true afterwards. Keeps the first client render identical to the server's. */
const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

export function WalletChip() {
  const hydrated = useHydrated();
  const { address, connected, connecting, isOwner } = useWallet();
  const connectors = useConnectors();
  const connect = useConnect();
  const [copied, setCopied] = useState(false);

  if (!connected || !address) {
    const busy = hydrated && (connect.isPending || connecting);
    return (
      <button type="button" className="connect" disabled={busy} onClick={() => connect.mutate({ connector: connectors[0], chainId: CHAIN_ID })}
        title={connect.error?.message.split("\n")[0]}>
        {busy ? "Connecting…" : connect.error?.message.includes("Provider not found") ? "No wallet found" : "Connect wallet"}
      </button>
    );
  }

  const copy = async () => {
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };
  return (
    <button type="button" className="pill wallet-chip" onClick={copy}
      aria-label={`Connected wallet ${shortAddr(address)}, ${isOwner ? "vault owner" : "viewer"}. Copy address`}>
      <span className={`wallet-dot${isOwner ? "" : " viewer"}`} />
      {copied ? "Copied" : shortAddr(address)}
      <span className={`role${isOwner ? "" : " viewer"}`}>{isOwner ? "Owner" : "Viewer"}</span>
      <span style={{ display: "flex", color: "var(--muted)" }}><Icon name="copy" size={13} stroke={1.8} /></span>
    </button>
  );
}

export function NetworkBanner() {
  const { wrongNetwork } = useWallet();
  const switchChain = useSwitchChain();
  if (!wrongNetwork) return null;
  return (
    <div role="alert" className="net-banner">
      <span className="net-icon"><Icon name="network" size={17} stroke={1.8} /></span>
      <div style={{ flex: 1, minWidth: 220 }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>Switch to {NETWORK_LABEL} ({CHAIN_ID})</div>
        <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>Your wallet is on another network, so Custos can’t read your vault.</div>
      </div>
      <button type="button" disabled={switchChain.isPending} onClick={() => switchChain.mutate({ chainId: CHAIN_ID })}>
        {switchChain.isPending ? "Switching…" : "Switch network"}
      </button>
    </div>
  );
}
