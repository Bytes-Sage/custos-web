"use client";
import { useActivity, useSellers } from "@/lib/hooks";
import { fmtUSD8 } from "@/lib/format";
import { shortAddr } from "@/lib/ui";

export interface HeroEvent { kind: "ok" | "block" | "refund"; verb: string; amount: string; sub: string }

const RULES: Record<string, string> = {
  OverPerPaymentCap: "Over per-payment limit",
  OverDailyCap: "Over daily budget",
  SellerReputationTooLow: "Seller reputation too low",
  SellerNotAllowed: "Seller not on your list",
  Frozen: "Vault frozen",
  NoMandate: "No active rules",
  MandateExpired: "Rules expired",
};

/** The latest real paid, blocked and refunded payments. Empty when the agent is offline or has done nothing yet. */
export function useHeroEvents(): HeroEvent[] {
  const { data: log } = useActivity();
  const { data: sellers } = useSellers();
  const name = (a: string) => sellers?.find((s) => s.wallet.toLowerCase() === a.toLowerCase())?.name ?? shortAddr(a);

  const events: HeroEvent[] = [];
  const paid = log?.find((a) => (a.kind === "confirmed" || a.kind === "released") && a.seller && a.amount);
  if (paid) events.push({ kind: "ok", verb: `Paid ${name(paid.seller!)}`, amount: `${fmtUSD8(BigInt(paid.amount!))} tUSD8`, sub: "Delivered · released" });
  const blocked = log?.find((a) => a.kind === "blocked" && a.seller && a.amount && a.data?.error);
  if (blocked) events.push({ kind: "block", verb: "Blocked", amount: `${fmtUSD8(BigInt(blocked.amount!))} tUSD8 to ${blocked.seller!.slice(0, 6)}…`, sub: RULES[blocked.data!.error!] ?? blocked.data!.error! });
  const refunded = log?.find((a) => (a.kind === "refunded" || a.kind === "rejected") && a.seller && a.amount);
  if (refunded) events.push({ kind: "refund", verb: "Refunded", amount: `${fmtUSD8(BigInt(refunded.amount!))} tUSD8`, sub: `${name(refunded.seller!)} ${refunded.kind === "rejected" ? "sent bad data" : "did not deliver"}` });
  return events;
}
