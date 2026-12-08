"use client";
import { type ReactNode, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sidebar } from "./sidebar";
import { TopBar } from "./topbar";
import { NetworkBanner } from "./wallet";
import { FULLSCREEN, MobileHeader, TabBar } from "./mobile";
import { Toasts, toast } from "./toast";
import { useVaultState } from "@/lib/vault";
import { useStreamSync } from "@/lib/stream";

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  useStreamSync();
  const frozen = useVaultState().vault?.frozen;
  useFreezeToast(frozen);
  return (
    <div className="shell">
      <Sidebar />
      <main className={`main${FULLSCREEN.includes(path) ? "" : " with-tabs"}${frozen ? " is-frozen" : ""}`}>
        <TopBar />
        <MobileHeader />
        <NetworkBanner />
        {frozen && (
          <div role="status" className="frozen-banner">
            <span aria-hidden="true">❄</span>
            <span>Agent paused. Payments are blocked until you unfreeze.</span>
            {path !== "/app" && <Link href="/app">Go to vault</Link>}
          </div>
        )}
        {children}
      </main>
      <TabBar />
      <Toasts />
    </div>
  );
}

/** A latch toast whenever the vault freezes or unfreezes, from this browser or from the phone. */
function useFreezeToast(frozen: boolean | undefined) {
  const prev = useRef(frozen);
  useEffect(() => {
    if (prev.current !== undefined && frozen !== undefined && prev.current !== frozen) {
      if (frozen) toast("frozen", "Vault frozen", "The agent cannot pay anyone.");
      else toast("unfrozen", "Vault unfrozen", "The agent can pay again, inside your rules.");
    }
    prev.current = frozen;
  }, [frozen]);
}
