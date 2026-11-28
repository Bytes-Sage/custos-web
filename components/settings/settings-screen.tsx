"use client";
import { useState } from "react";
import { useBlockNumber } from "wagmi";
import { CopyChip } from "@/components/copy-button";
import { Icon } from "@/components/icon";
import { ThemeCards } from "@/components/theme-switcher";
import { WalletChip } from "@/components/wallet";
import { AGENT_ID, VAULT, chain, deployment } from "@/lib/chain";
import { CHAIN_ID, EXPLORER, RPC_URL } from "@/lib/env";
import { fmtUSD8 } from "@/lib/format";
import { useWallet } from "@/lib/hooks";
import { shortAddr } from "@/lib/ui";
import { useVaultActions, useVaultState } from "@/lib/vault";

const CONTRACTS: [name: string, sub: string, address: string][] = [
  ["CustosVault", "Demo vault · holds funds and checks every payment", VAULT],
  ["CustosEscrow", "Opens, releases and refunds escrows", deployment.CustosEscrow],
  ["ReputationRegistry", "ERC-8004-style reviews and scores", deployment.ReputationRegistry],
  ["CustosReputationAdapter", "Turns escrow results into reviews", deployment.CustosReputationAdapter],
  ["IdentityRegistry", "ERC-8004 identities for the agent and sellers", deployment.IdentityRegistry],
  ["CustosFactory", "Creates vaults", deployment.CustosFactory],
  ["tUSD8", "Test stablecoin (6 decimals)", deployment.tUSD8],
];

const strip = (url: string) => url.replace(/^https?:\/\//, "");

function Network() {
  const block = useBlockNumber({ chainId: CHAIN_ID, query: { refetchInterval: 15_000 } });
  const up = block.data !== undefined && !block.isError;
  return (
    <section className="set-section">
      <div className="set-head">
        <h3>Network</h3>
        <span className={`streaming${up ? "" : " off"}`}><i />{up ? "Connected" : "Not reachable"}</span>
      </div>
      <dl className="set-list">
        <div><dt>Network</dt><dd>{chain.name}</dd></div>
        <div><dt>Chain ID</dt><dd className="mono">{CHAIN_ID}</dd></div>
        <div><dt>RPC</dt><dd className="mono"><span className="web-only">{RPC_URL}</span><span className="mob-only">{strip(RPC_URL)}</span></dd></div>
        <div><dt>Explorer</dt><dd><a href={EXPLORER} target="_blank" rel="noreferrer">{strip(EXPLORER)}</a></dd></div>
      </dl>
    </section>
  );
}

function Wallets({ agent }: { agent?: string }) {
  const { address, connected, isOwner } = useWallet();
  const rows = [
    { badge: "OW", tone: "var(--accent)", name: connected ? `${isOwner ? "Owner" : "Viewer"} wallet · connected` : "Owner wallet", address },
    { badge: "AI", tone: "var(--escrow)", name: `Agent · ERC-8004 #${AGENT_ID}`, address: agent },
  ];
  return (
    <section className="set-section">
      <div className="set-head"><h3>Wallets</h3></div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {rows.map((w) => (
          <div key={w.badge} className="wallet-row">
            <span className="wallet-badge" style={{ "--c": w.tone } as React.CSSProperties}>{w.badge}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="ellipsis" style={{ fontSize: 13.5, fontWeight: 500 }}>{w.name}</div>
              <div className="mono" style={{ fontSize: 12, color: "var(--muted)" }}>{w.address ? shortAddr(w.address) : "Not connected"}</div>
            </div>
            {w.address && <CopyChip value={w.address} label={`${w.name} address`} className="copy-chip boxed">Copy</CopyChip>}
          </div>
        ))}
        {!connected && <div style={{ alignSelf: "flex-start" }}><WalletChip /></div>}
      </div>
    </section>
  );
}

/** Withdraw and revoke. Each needs a second click before the wallet is asked to sign. */
function Danger() {
  const { vault } = useVaultState();
  const wallet = useWallet();
  const actions = useVaultActions();
  const [armed, setArmed] = useState<"withdraw" | "revoke">();
  const allowed = wallet.isOwner && !wallet.wrongNetwork && !actions.pending;
  const busy = actions.pending === "wallet" ? "Confirm in your wallet…" : actions.pending === "chain" ? "Waiting for the network…" : null;
  const balance = vault?.balance;

  const click = async (which: "withdraw" | "revoke") => {
    if (armed !== which) return setArmed(which);
    if (which === "withdraw" && balance) await actions.withdraw(balance);
    if (which === "revoke") await actions.revoke();
    setArmed(undefined);
  };
  const note = !wallet.connected ? "Connect the owner wallet to make changes."
    : wallet.wrongNetwork ? "Switch network to make changes."
    : !wallet.isOwner ? `Only the owner can do this.${wallet.owner ? ` Connect ${shortAddr(wallet.owner)} to make changes.` : ""}` : null;

  return (
    <section className="danger">
      <div className="danger-head">
        <span style={{ color: "var(--blocked-hi)", display: "flex" }}><Icon name="alert" size={16} stroke={1.8} /></span>
        <h3>Danger zone</h3>
        <span className="web-only" style={{ marginLeft: "auto", fontSize: 11.5, color: "var(--muted)" }}>
          Owner only{wallet.connected && wallet.address ? <> · <span className="mono">{shortAddr(wallet.address)}</span> connected</> : null}
        </span>
      </div>
      <div className="danger-row">
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontSize: 13.5, fontWeight: 500 }}>Withdraw funds</div>
          <div className="danger-text">Move the balance ({balance === undefined ? "—" : fmtUSD8(balance)} tUSD8) back to your owner wallet with withdraw(amount). Open escrows still settle.</div>
        </div>
        <button type="button" className="danger-btn" disabled={!allowed || !balance} title={note ?? undefined} onClick={() => void click("withdraw")}>
          {armed === "withdraw" ? busy ?? "Confirm · signs withdraw(amount)" : "Withdraw"}
        </button>
      </div>
      <div className="danger-row">
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontSize: 13.5, fontWeight: 500 }}>Revoke rules</div>
          <div className="danger-text">Removes the mandate with revokeMandate(), so the agent can’t pay anyone until you save new rules. (Swapping the agent is a separate action: setAgent.)</div>
        </div>
        <button type="button" className={`danger-btn red${armed === "revoke" ? " armed" : ""}`} disabled={!allowed || !vault?.hasRules} title={note ?? undefined} onClick={() => void click("revoke")}>
          {armed === "revoke" ? busy ?? "Click again · signs revokeMandate()" : vault && !vault.hasRules ? "Rules revoked" : "Revoke rules"}
        </button>
      </div>
      {note && <div style={{ padding: "0 22px 18px", fontSize: 12.5, color: "var(--text-2)" }}>{note}</div>}
    </section>
  );
}

export function SettingsScreen() {
  const { vault } = useVaultState();
  return (
    <div className="content narrow">
      <div className="web-only" style={{ animation: "fade .5s ease both" }}>
        <h2 style={{ margin: 0, fontSize: 26, fontWeight: 600, letterSpacing: "-0.03em" }}>Settings</h2>
        <p style={{ margin: "6px 0 0", fontSize: 14, color: "var(--muted)" }}>Appearance, network, wallets and contracts.</p>
      </div>
      <section className="card settings-theme">
        <h3>Theme</h3>
        <p className="web-only">You can also switch from the top bar.</p>
        <ThemeCards sample={vault ? fmtUSD8(vault.balance) : undefined} />
      </section>
      <div className="set-grid">
        <Network />
        <Wallets agent={vault?.agent} />
      </div>
      <section className="set-section flush">
        <div className="set-head" style={{ padding: "20px 22px 8px", display: "block" }}>
          <h3>Contracts</h3>
          <p className="web-only">Deployed on Aevum, read from aevum.json. Click to copy the full address. The ML-DSA-65 rules signature is checked by the agent off-chain before every payment; the vault stores the hash of your post-quantum public key, so a changed key is noticed.</p>
        </div>
        {CONTRACTS.map(([name, sub, address]) => (
          <div key={name} className="contract-row">
            <span className="contract-icon web-only">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 500 }}>{name}</div>
              <div className="web-only" style={{ fontSize: 12, color: "var(--muted)" }}>{sub}</div>
            </div>
            <CopyChip value={address} label={`${name} address`} className="copy-chip boxed">{shortAddr(address)}</CopyChip>
          </div>
        ))}
      </section>
      <Danger />
    </div>
  );
}
