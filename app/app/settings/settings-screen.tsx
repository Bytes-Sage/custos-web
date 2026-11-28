"use client";
import { useReadContract } from "wagmi";
import { ThemeCards } from "@/components/theme-switcher";
import { custosVaultAbi } from "@/lib/abi";
import { VAULT } from "@/lib/chain";
import { CHAIN_ID } from "@/lib/env";
import { fmtUSD8 } from "@/lib/format";

// Theme only for now. Network, wallets, contracts and the danger zone come with the Settings step.
export function SettingsScreen() {
  const balance = useReadContract({ address: VAULT, abi: custosVaultAbi, functionName: "balance", chainId: CHAIN_ID });
  return (
    <div className="content narrow">
      <div className="web-only" style={{ animation: "fade .5s ease both" }}>
        <h2 style={{ margin: 0, fontSize: 26, fontWeight: 600, letterSpacing: "-0.03em" }}>Settings</h2>
        <p style={{ margin: "6px 0 0", fontSize: 14, color: "var(--muted)" }}>Appearance, network, wallets and contracts.</p>
      </div>
      <section className="card settings-theme">
        <h3>Theme</h3>
        <p className="web-only">You can also switch from the top bar.</p>
        <ThemeCards sample={balance.data === undefined ? undefined : fmtUSD8(balance.data)} />
      </section>
    </div>
  );
}
