"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icon";
import { Logo } from "./logo";
import { useVaultState } from "@/lib/vault";
import { useBalance } from "wagmi";
import { formatEther } from "viem";
import { Latch } from "./latch";
import { useEscrows, useMandate, useNow, useOwner } from "@/lib/hooks";
import { CHAIN_ID } from "@/lib/env";
import { fmtUSD8 } from "@/lib/format";
import { shortAddr } from "@/lib/ui";
import type { IconName } from "@/lib/icons.gen";

const WORKSPACE: [href: string, label: string, icon: IconName][] = [
  ["/app", "Vault", "vault"],
  ["/app/activity", "Activity", "activity"],
  ["/app/sellers", "Sellers", "sellers"],
  ["/app/escrows", "Escrows", "escrow"],
  ["/app/rules", "Rules", "rules"],
  ["/app/run", "Run Agent", "run-agent"],
];

export function Sidebar() {
  const path = usePathname();
  const frozenNow = useVaultState().vault?.frozen ?? false;
  const escrows = useEscrows();
  const active = escrows.data?.filter((e) => e.status === "open" || e.status === "delivered").length ?? 0;
  const { data: owner } = useOwner();

  const item = (href: string, label: string, icon: IconName) => (
    <Link key={href} href={href} className="nav" aria-current={path === href ? "page" : undefined}>
      {href === "/app" ? <span className="nav-latch"><Latch size={18} stroke={12} frozen={frozenNow} color={frozenNow ? undefined : "currentColor"} cut="transparent" label="" /></span> : <Icon name={icon} stroke={1.5} />}
      {label}
      {path === href && href === "/app" && <span className="nav-dot" />}
      {href === "/app/escrows" && active > 0 && <span className="nav-badge">{active}</span>}
    </Link>
  );

  return (
    <aside className="side">
      <Link href="/" className="brand">
        <Logo frozen={frozenNow} />
        <span className="brand-text">
          <span className="brand-name">Custos</span>
          <span className="brand-sub">Agent payment guard</span>
        </span>
      </Link>
      <nav className="side-nav" aria-label="Main">
        <span className="side-label">Workspace</span>
        {WORKSPACE.map((n) => item(...n))}
        <span className="side-label gap">System</span>
        {item("/app/settings", "Settings", "settings")}
      </nav>
      <div className="side-foot">
        <MandateCard />
        <OwnerCard owner={owner} />
      </div>
    </aside>
  );
}

function OwnerCard({ owner }: { owner?: `0x${string}` }) {
  const gas = useBalance({ address: owner, chainId: CHAIN_ID, query: { enabled: !!owner, refetchInterval: 30_000 } });
  const initials = owner ? owner.slice(2, 4).toUpperCase() : "··";
  return (
    <div className="owner-card">
      <span className="owner-avatar" aria-hidden="true">{initials}</span>
      <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.3, minWidth: 0 }}>
        <span style={{ fontSize: 12.5, fontWeight: 500 }}>Owner wallet</span>
        <span className="mono" style={{ fontSize: 11, color: "var(--muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {owner ? shortAddr(owner) : "—"}{gas.data && <> · {Number(formatEther(gas.data.value)).toFixed(3)} {gas.data.symbol}</>}
        </span>
      </span>
    </div>
  );
}

/** "MANDATE · ✓ Signed" with the live limits from the chain in a 2×2 grid. */
function MandateCard() {
  const { data: m, isError } = useMandate();
  const { vault: v } = useVaultState();
  const now = useNow();
  const days = v && now && v.hasRules ? Math.max(0, Math.floor((v.expiry - now / 1000) / 86_400)) : undefined;
  const [state, color] = isError ? ["Offline", "var(--muted)"]
    : !m ? ["Checking…", "var(--muted)"]
    : m.ok ? ["✓ Signed", "var(--accent)"]
    : ["⚠ Not valid", "var(--blocked)"];
  const cell = (value: React.ReactNode, label: string) => (
    <div><b className="mono">{value}</b><span>{label}</span></div>
  );
  return (
    <div className="mandate-card" title={m && !m.ok ? m.reason : "Signed with ML-DSA-65 (post-quantum). The agent checks it before every payment."}>
      <div className="mandate-title">
        <span>MANDATE</span><span className="faint">·</span><span style={{ color }}>{state}</span>
        {m && <span className="mono faint" style={{ marginLeft: "auto", fontWeight: 500 }}>#{m.nonce}</span>}
      </div>
      <div className="mandate-grid">
        {cell(v ? fmtUSD8(v.maxPerPayment) : "—", "per payment")}
        {cell(v ? fmtUSD8(v.maxPerDay) : "—", "per day")}
        {cell(days === undefined ? "—" : `${days} d`, "until expiry")}
        {cell(v ? `≥ ${v.minSellerScore}` : "—", "seller score")}
      </div>
      <div className="mandate-sub">ML-DSA-65 · post-quantum</div>
    </div>
  );
}
