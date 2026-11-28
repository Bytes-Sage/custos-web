"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icon";
import { Logo } from "./logo";
import { useEscrows, useMandate, useMandateSetAt, useNow, useOwner } from "@/lib/hooks";
import { duration, shortAddr } from "@/lib/ui";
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
  const escrows = useEscrows();
  const active = escrows.data?.filter((e) => e.status === "open" || e.status === "delivered").length ?? 0;
  const { data: owner } = useOwner();

  const item = (href: string, label: string, icon: IconName) => (
    <Link key={href} href={href} className="nav" aria-current={path === href ? "page" : undefined}>
      <Icon name={icon} />
      {label}
      {path === href && href === "/app" && <span className="nav-dot" />}
      {href === "/app/escrows" && active > 0 && <span className="nav-badge">{active}</span>}
    </Link>
  );

  return (
    <aside className="side">
      <Link href="/" className="brand">
        <Logo />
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
        <div className="owner-card">
          <span className="owner-avatar"><span /></span>
          <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.25, minWidth: 0 }}>
            <span style={{ fontSize: 12.5, fontWeight: 500 }}>Owner wallet</span>
            <span className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>{owner ? shortAddr(owner) : "—"}</span>
          </span>
        </div>
      </div>
    </aside>
  );
}

function MandateCard() {
  const { data: m, isError } = useMandate();
  const setAt = useMandateSetAt(m?.setInTx);
  const now = useNow();
  const expiry = m?.view ? Number(m.view.expiry) : undefined;
  const left = expiry && now ? expiry - now / 1000 : undefined;
  const used = expiry && setAt && now ? Math.min(1, Math.max(0, (now / 1000 - setAt) / (expiry - setAt))) : undefined;

  let text = "Checking the rules…";
  if (isError) text = "The agent service is offline, so the rules can’t be checked.";
  else if (m && !m.ok) text = m.reason;
  else if (m && left !== undefined)
    text = `Checked by the agent with ML-DSA-65 before every payment. ${left > 0 ? `Expires in ${duration(left)}.` : "Expired."}`;

  return (
    <div className="mandate-card">
      <div className="mandate-title">
        <Icon name="lock" size={14} stroke={1.8} />
        {m ? `Mandate · nonce ${m.nonce}` : "Mandate"}
      </div>
      <div className="mandate-text">{text}</div>
      <div className="mandate-track">
        {used !== undefined && <div className="mandate-fill" style={{ width: `${used * 100}%` }} />}
      </div>
    </div>
  );
}
