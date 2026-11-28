// One row per payment attempt, built from the agent's escrows (money moved into escrow)
// and its log (blocked attempts, which never get an escrow). Used by Vault and Activity.
import type { Activity, EscrowRow, SellerInfo } from "./api";
import { deployment } from "./chain";
import { shortAddr } from "./ui";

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
