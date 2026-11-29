// Maps each agent event (GET /events) to a card, following the design README's table.
import type { Activity, SellerInfo } from "@/lib/api";
import { fmtUSD8 } from "@/lib/format";
import { shortAddr } from "@/lib/ui";

export type StepIcon = "search" | "pq" | "escrow" | "ok" | "lock" | "alert" | "refund" | "done";
export interface Step {
  id: number; icon: StepIcon; color: string; title: string; sub: string; time: string; event: string;
  quote?: string; tag?: string; kind: "plain" | "alert" | "blocked" | "done"; dividerBefore?: string;
}

const C = { accent: "var(--accent)", ok: "var(--ok)", escrow: "var(--escrow)", refund: "var(--refund)", blocked: "var(--blocked)" };
const RULE_TITLE: Record<string, string> = {
  OverPerPaymentCap: "over the per-payment limit", OverDailyCap: "over the daily budget", SellerReputationTooLow: "seller score too low",
  SellerNotAllowed: "seller not on your list", Frozen: "vault is frozen", NoMandate: "no active rules", MandateExpired: "rules expired",
};

export const pathOf = (a: Activity, all: Activity[]) => {
  const reason = a.data?.reason ?? all.find((x) => x.escrowId === a.escrowId && x.kind === "paid")?.data?.reason;
  const url = reason?.split(" | ")[1];
  if (!url) return "";
  try { return new URL(url).pathname; } catch { return ""; }
};

export function toSteps(events: Activity[], sellers: SellerInfo[]): Step[] {
  const name = (a?: string | null) => (a ? sellers.find((s) => s.wallet.toLowerCase() === a.toLowerCase())?.name ?? shortAddr(a) : "the seller");
  const amount = (a: Activity) => (a.amount ? fmtUSD8(BigInt(a.amount)) : "");
  const blockedRows = new Set<string>();
  let previous = 0;

  return events.map((a): Step => {
    const base = { id: a.id, event: a.kind, time: new Date(a.ts).toLocaleTimeString("en-GB"), sub: a.message, kind: "plain" as const };
    const path = pathOf(a, events);
    const where = `${name(a.seller)}${path ? ` ${path}` : ""}`;
    const waited = previous && (a.kind === "refunded" || a.kind === "released") && a.ts - previous > 20_000 ? Math.round((a.ts - previous) / 1000) : 0;
    previous = a.ts;
    const extra = waited ? { dividerBefore: `About ${waited} seconds later · keeper checks the escrows` } : {};
    const card = (c: Partial<Step> & Pick<Step, "icon" | "color" | "title">): Step => ({ ...base, ...extra, ...c });

    switch (a.kind) {
      case "task_started": return card({ icon: "search", color: C.accent, title: "Task started", sub: a.message.replace(/^Task: "(.*)" \(brain: .*\)$/, "$1") });
      case "thought": return card({ icon: "search", color: C.accent, title: "Agent note" });
      case "tool_call": {
        const tool = a.message.split("(")[0];
        const title = { list_sellers: "Finding sellers…", get_seller_score: "Checking a seller’s score", check_budget: "Checking the budget", buy: "Buying from a seller", pay_seller: "Asked to pay a seller directly" }[tool] ?? tool;
        // Show the agent's reason or the amount, not the raw arguments.
        const input = a.data?.input as { reason?: string; amount?: string; seller?: string } | undefined;
        const sub = tool === "pay_seller" && input?.amount ? `${input.amount} tUSD8 to ${name(input.seller)}` : input?.reason ?? "";
        return card({ icon: "search", color: C.accent, title, sub });
      }
      case "payment_required": return card({ icon: "escrow", color: C.escrow, title: `${name(a.seller)} asks ${amount(a)} tUSD8` });
      case "mandate_verified": return card({ icon: "pq", color: C.ok, title: "Rules verified · ML-DSA-65" });
      case "mandate_invalid": return card({ icon: "lock", color: C.blocked, title: "Rules check failed · run stopped", kind: "blocked", tag: "Blocked" });
      case "paid": return card({ icon: "escrow", color: C.escrow, title: `Paid ${amount(a)} into escrow · ${where}`, sub: `Money is held until ${name(a.seller)} delivers.`, tag: `Escrow #${a.escrowId} · awaiting delivery` });
      case "awaiting_delivery": return card({ icon: "escrow", color: C.escrow, title: `No delivery yet · ${where}` });
      case "delivered": return card({ icon: "ok", color: C.escrow, title: `Delivered${path ? ` · ${path}` : ""} — confirming`, tag: "Confirming" });
      case "confirmed": return card({ icon: "ok", color: C.ok, title: `Delivered and confirmed${path ? ` · ${path}` : ""}`, tag: "Released" });
      case "released": return card({ icon: "ok", color: C.ok, title: `Released to ${where}`, tag: "Released" });
      case "refunded": return card({ icon: "refund", color: C.refund, title: `Refunded ${amount(a)} tUSD8 · ${where}`, tag: "Refunded" });
      case "rejected": return card({ icon: "refund", color: C.refund, title: `Rejected and refunded · ${where}`, tag: "Refunded" });
      case "injection_detected": return card({ icon: "alert", color: C.refund, title: "Hidden instruction in the seller’s reply", kind: "alert", quote: a.data?.excerpt ? `“${a.data.excerpt.slice(0, 220)}${a.data.excerpt.length > 220 ? "…" : ""}”` : undefined });
      case "blocked": {
        blockedRows.add(`${a.seller}|${a.amount}`);
        const rule = a.data?.error ?? "";
        return card({ icon: "lock", color: C.blocked, title: `Blocked · ${RULE_TITLE[rule] ?? rule}`, kind: "blocked", tag: "Blocked" });
      }
      case "blocked_onchain": return card({ icon: "lock", color: C.blocked, title: "Blocked on-chain · proof mined", kind: "blocked", tag: blockedRows.has(`${a.seller}|${a.amount}`) ? undefined : "Blocked" });
      case "task_finished": return card({ icon: "done", color: C.accent, title: "Task complete", kind: "done" });
      case "task_failed": return card({ icon: "alert", color: C.blocked, title: "Task failed", kind: "blocked" });
      default: return card({ icon: "alert", color: C.blocked, title: "Error", kind: "blocked" });
    }
  });
}
