"use client";
import { type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./sidebar";
import { TopBar } from "./topbar";
import { NetworkBanner } from "./wallet";
import { FULLSCREEN, MobileHeader, TabBar } from "./mobile";
import { Toasts } from "./toast";
import { useStreamSync } from "@/lib/stream";

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  useStreamSync();
  return (
    <div className="shell">
      <Sidebar />
      <main className={`main${FULLSCREEN.includes(path) ? "" : " with-tabs"}`}>
        <TopBar />
        <MobileHeader />
        <NetworkBanner />
        {children}
      </main>
      <TabBar />
      <Toasts />
    </div>
  );
}
