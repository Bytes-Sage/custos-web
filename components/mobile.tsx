"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icon";
import { Logo } from "./logo";
import { useVaultState } from "@/lib/vault";
import { NETWORK_LABEL } from "@/lib/chain";
import { CHAIN_ID } from "@/lib/env";
import { PAGES } from "@/lib/pages";
import type { IconName } from "@/lib/icons.gen";

/** Screens that have a back button and no tab bar in the design. */
export const FULLSCREEN = ["/app/run", "/app/settings"];

/** These screens draw their own mobile header, because it shows live numbers. */
const OWN_HEADER = ["/app/run", "/app/activity", "/app/escrows", "/app/rules"];

/** Title row with a subtitle and the menu, used by screens that draw their own header. */
export function MobileTop({ title, sub }: { title: string; sub?: React.ReactNode }) {
  return (
    <header className="mobile-header">
      <div>
        {sub && <div style={{ fontSize: 12, color: "var(--muted)" }}>{sub}</div>}
        <h1>{title}</h1>
      </div>
      <MoreMenu />
    </header>
  );
}

export function MobileHeader() {
  const frozenNow = useVaultState().vault?.frozen ?? false;
  const path = usePathname();
  if (OWN_HEADER.includes(path)) return null;
  const title = PAGES[path]?.mobile;
  if (FULLSCREEN.includes(path)) {
    return (
      <header className="mobile-header back">
        <Link href="/app" aria-label="Back to vault" className="icon-btn"><Icon name="arrow-left" stroke={2} /></Link>
        <h1>{title}</h1>
      </header>
    );
  }
  return (
    <header className="mobile-header">
      {path === "/app" ? (
        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Logo size={30} frozen={frozenNow} />
          <span style={{ lineHeight: 1.15 }}>
            <span style={{ display: "block", fontSize: 16, fontWeight: 600, letterSpacing: "-0.02em" }}>Custos</span>
            <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "var(--muted)" }}>
              <span className="live-dot" style={{ width: 6, height: 6 }} />
              {NETWORK_LABEL.split(" ")[0]} · {CHAIN_ID}
            </span>
          </span>
        </span>
      ) : <h1>{title}</h1>}
      <MoreMenu />
    </header>
  );
}

const MORE: [href: string, label: string, sub: string, icon: IconName | "info"][] = [
  ["/app/run", "Run Agent", "Watch Custos guard a live task", "run-agent"],
  ["/app/settings", "Settings", "Theme, network, wallets", "settings"],
  ["/", "About Custos", "How escrow and reputation work", "info"],
];

export function MoreMenu() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="icon-btn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d={open ? "M6 6l12 12" : "M4 8h16"} /><path d={open ? "M18 6L6 18" : "M4 16h10"} />
        </svg>
      </button>
      {open && (
        <>
          <button type="button" className="scrim" aria-label="Close menu" onClick={() => setOpen(false)} />
          <nav className="more-menu" aria-label="More">
            {MORE.map(([href, label, sub, icon], i) => (
              <div key={href}>
                {i === 2 && <div className="more-rule" />}
                <Link href={href} className="more-item" style={{ animationDelay: `${40 + i * 50}ms` }} onClick={() => setOpen(false)}>
                  <span className={`more-tile${i === 0 ? " accent" : ""}`}>
                    {icon === "info" ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
                    ) : <Icon name={icon} stroke={1.7} />}
                  </span>
                  <span className="more-text"><b>{label}</b><small>{sub}</small></span>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--faint)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                </Link>
              </div>
            ))}
          </nav>
        </>
      )}
    </>
  );
}

const TABS: [href: string, label: string, icon: IconName][] = [
  ["/app", "Vault", "vault"],
  ["/app/activity", "Activity", "activity"],
  ["/app/sellers", "Sellers", "sellers"],
  ["/app/rules", "Rules", "rules"],
];

export function TabBar() {
  const path = usePathname();
  if (FULLSCREEN.includes(path)) return null;
  return (
    <nav className="tabbar" aria-label="Tabs">
      {TABS.map(([href, label, icon]) => (
        <Link key={href} href={href} className="tab" aria-current={path === href ? "page" : undefined}>
          <span><Icon name={icon} stroke={1.7} /></span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
