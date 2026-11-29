// One row per payment attempt, built from the agent's escrows (money moved into escrow)
// and its log (blocked attempts, which never get an escrow). Used by Vault and Activity.
import type { Activity, EscrowRow, SellerInfo } from "./api";
import { deployment } from "./chain";
import { shortAddr } from "./ui";
import { fmtUSD8 } from "./format";

export type PaymentGroup = "released" | "escrow" | "refunded" | "blocked";

export interface Payment {
  key: string;
  ts: number; // unix ms
  group: PaymentGroup;
  label: string;
  seller: `0x${string}`;
  name: string;
  initial: string;
  amount: bigint;
  note: string;
  escrowId?: string;
  txHash?: `0x${string}`;
  receiptHash?: string;
  rule?: string; // vault error name, blocked only
  limit?: string; // blocked only: what the rule allows
  tried?: string; // blocked only: what was asked
  reason?: string; // why the agent wanted to pay
  path?: string; // "/weather"
  escrow?: EscrowRow;
  openTx?: `0x${string}`;
  steps: PaymentStep[];
}

export interface PaymentStep { title: string; ts?: number; tone: "start" | "state" | "neutral" }

/** Turns a blocked row's vault error arguments into "Limit" and "Tried". */
function ruleNumbers(rule: string | undefined, args: unknown[] = [], amount: bigint) {
  const money = (v: unknown) => fmtUSD8(BigInt(String(v)));
  if (rule === "OverPerPaymentCap") return { limit: money(args[1]), tried: money(args[0]) };
  if (rule === "OverDailyCap") return { limit: money(args[2]), tried: fmtUSD8(BigInt(String(args[0])) + BigInt(String(args[1]))) };
  if (rule === "SellerReputationTooLow") return { limit: `≥ ${args[2]}`, tried: `score ${args[1]}` };
  return { limit: "—", tried: fmtUSD8(amount) };
}

const resourcePath = (url: string | null) => {
  if (!url) return null;
  try { return new URL(url).pathname; } catch { return null; }
};

export function buildPayments(activity: Activity[], escrows: EscrowRow[], sellers: SellerInfo[]): Payment[] {
  const who = (address: `0x${string}`) => {
    const known = sellers.find((s) => s.wallet.toLowerCase() === address.toLowerCase());
    return { seller: address, name: known?.name ?? shortAddr(address), initial: known ? known.name.charAt(0).toUpperCase() : "!" };
  };

  const eventAt = (escrowId: string, ...kinds: Activity["kind"][]) =>
    activity.find((a) => a.escrowId === escrowId && kinds.includes(a.kind))?.ts;

  const stepsFor = (e: EscrowRow): PaymentStep[] => {
    const steps: PaymentStep[] = [{ title: "Paid into escrow", ts: e.createdAt, tone: "start" }];
    const delivered = eventAt(e.id, "delivered");
    const settled = eventAt(e.id, "confirmed", "released", "refunded", "rejected");
    if (e.status === "open") steps.push({ title: `Awaiting delivery · ${deployment.deliveryWindow} s window`, tone: "state" });
    else if (e.status === "delivered") steps.push({ title: "Seller delivered", ts: delivered, tone: "start" }, { title: `Confirming · ${deployment.reviewWindow} s review window`, tone: "state" });
    else if (e.status === "confirmed" || e.status === "released") steps.push({ title: "Seller delivered · receipt checked", ts: delivered, tone: "state" }, { title: "Released to seller", ts: settled, tone: "state" });
    else if (e.status === "rejected") steps.push({ title: "Delivery rejected by the agent", ts: settled, tone: "state" }, { title: "Refunded to vault", ts: settled, tone: "state" });
    else steps.push({ title: `No delivery within ${deployment.deliveryWindow} s`, ts: settled, tone: "state" }, { title: "Refunded to vault by keeper", ts: settled, tone: "state" });
    return steps;
  };

  const fromEscrows: Payment[] = escrows.map((e) => {
    const path = resourcePath(e.resource);
    const agentReason = e.reason.split(" | ")[0];
    const [group, label, text]: [PaymentGroup, string, string] =
      e.status === "open" ? ["escrow", "Awaiting delivery", agentReason]
      : e.status === "delivered" ? ["escrow", "Confirming", agentReason]
      : e.status === "confirmed" ? ["released", "Released", "Delivered and confirmed"]
      : e.status === "released" ? ["released", "Released", "Delivered and released"]
      : e.status === "rejected" ? ["refunded", "Refunded", "Bad data. Rejected and refunded."]
      : ["refunded", "Refunded", `No delivery in ${deployment.deliveryWindow} s. Refunded by keeper.`];
    return {
      key: `e${e.id}`, ts: e.createdAt, group, label, ...who(e.seller), amount: BigInt(e.amount),
      note: path ? `${path} · ${text}` : text, escrowId: e.id,
      txHash: e.settleTx ?? e.openTx, receiptHash: e.receiptHash ?? undefined,
      reason: agentReason, path: path ?? undefined, escrow: e, openTx: e.openTx, steps: stepsFor(e),
    };
  });

  // In demo mode one refused payment is logged twice: `blocked`, then `blocked_onchain` with the
  // mined revert. Merge them so it counts once.
  const refused: Payment[] = [];
  const waitingProof: Payment[] = [];
  for (const a of [...activity].sort((x, y) => x.id - y.id)) {
    if (!a.seller || !a.amount) continue;
    if (a.kind === "blocked_onchain") {
      const i = waitingProof.findIndex((p) => p.seller === a.seller && p.amount === BigInt(a.amount!));
      if (i >= 0) { waitingProof[i].txHash = a.txHash ?? undefined; waitingProof.splice(i, 1); continue; }
    }
    if (a.kind !== "blocked" && a.kind !== "mandate_invalid" && a.kind !== "blocked_onchain") continue;
    const row: Payment = {
      key: `a${a.id}`, ts: a.ts, group: "blocked", label: "Blocked", ...who(a.seller), amount: BigInt(a.amount),
      note: a.message, rule: a.data?.error, txHash: a.txHash ?? undefined,
      reason: a.data?.reason?.split(" | ")[0], ...ruleNumbers(a.data?.error, a.data?.args, BigInt(a.amount)),
      steps: [{ title: "Agent asked to pay", ts: a.ts, tone: "neutral" }, { title: "Vault refused · no escrow opened", ts: a.ts, tone: "state" }],
    };
    refused.push(row);
    if (a.kind === "blocked") waitingProof.push(row);
  }

  return [...fromEscrows, ...refused].sort((a, b) => b.ts - a.ts);
}

export const isSameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

/** "09:14" today, otherwise "Nov 27". */
export const timeLabel = (ts: number, now: number) =>
  isSameDay(ts, now)
    ? new Date(ts).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** "13:40:05" today, otherwise "Nov 27". */
export const stepTime = (ts: number | undefined, now: number) =>
  ts === undefined ? "Live"
  : isSameDay(ts, now) ? new Date(ts).toLocaleTimeString("en-GB")
  : new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
