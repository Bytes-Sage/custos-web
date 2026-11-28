"use client";
import { usePathname } from "next/navigation";
import { useBlockNumber } from "wagmi";
import { ThemeDots } from "./theme-switcher";
import { WalletChip } from "./wallet";
import { useNow } from "@/lib/hooks";
import { NETWORK_LABEL } from "@/lib/chain";
import { CHAIN_ID } from "@/lib/env";
import { PAGES } from "@/lib/pages";

export function TopBar() {
  const page = PAGES[usePathname()];
  const now = useNow();
  const hour = now ? new Date(now).getHours() : null;
  const greeting = hour === null ? "" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return (
    <header className="topbar">
      <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
        <span className="crumb">{page?.crumb}</span>
        <h1 className="page-title">{page ? page.title ?? greeting : ""}</h1>
      </div>
      <div className="top-actions">
        <NetworkPill />
        <WalletChip />
        <ThemeDots />
      </div>
    </header>
  );
}

/** The dot is live only while the RPC is answering. */
function NetworkPill() {
  const block = useBlockNumber({ chainId: CHAIN_ID, query: { refetchInterval: 15_000 } });
  const up = block.data !== undefined && !block.isError;
  return (
    <span className="pill" title={up ? `Block ${block.data}` : "Waiting for the RPC"}>
      <span className={`live-dot${up ? "" : " off"}`} />
      {NETWORK_LABEL} <span className="faint">·</span> <span className="mono">{CHAIN_ID}</span>
    </span>
  );
}
