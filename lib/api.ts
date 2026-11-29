// Shapes returned by the agent service (custos-backend/agent/src/api and the services behind it).
import { AGENT_API } from "./env";

export interface MandateView {
  vault: `0x${string}`; agent: `0x${string}`; token: `0x${string}`; frozen: boolean;
  maxPerPayment: string; maxPerDay: string; expiry: string; minSellerScore: number; nonce: string;
  sellersHash: `0x${string}`; mandateHash: `0x${string}`; pqPublicKeyHash: `0x${string}`;
}

export interface MandateStatus {
  ok: boolean; reason: string; mandateHash: `0x${string}`; nonce: string; pqPublicKeyHash: `0x${string}`;
  checkedAt: number; view?: MandateView; setInTx?: `0x${string}`;
}

export interface EscrowRow {
  id: string; taskId: string | null; seller: `0x${string}`; resource: string | null; amount: string;
  status: "open" | "delivered" | "confirmed" | "rejected" | "released" | "refunded";
  deliverBy: number; reviewEndsAt: number | null; receiptHash: string | null; responseHash: string | null;
  reason: string; reasonHash: string; openTx: `0x${string}`; settleTx: `0x${string}` | null; createdAt: number;
}

export async function agentGet<T>(path: string): Promise<T> {
  const res = await fetch(`${AGENT_API}${path}`, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Agent answered HTTP ${res.status} for ${path}`);
  return res.json() as Promise<T>;
}

export type ActivityKind =
  | "task_started" | "task_finished" | "task_failed" | "thought" | "tool_call"
  | "payment_required" | "mandate_verified" | "mandate_invalid"
  | "blocked" | "blocked_onchain" | "paid" | "delivered" | "confirmed" | "rejected"
  | "awaiting_delivery" | "refunded" | "released" | "injection_detected" | "error";

export interface Activity {
  id: number; ts: number; taskId: string | null; kind: ActivityKind; message: string;
  seller?: `0x${string}` | null; amount?: string | null; escrowId?: string | null; txHash?: `0x${string}` | null;
  data?: { error?: string; args?: unknown[]; reason?: string; excerpt?: string; explorer?: string; score?: number; name?: string; input?: unknown };
}

export interface SellerInfo {
  name: string; baseUrl: string; wallet: `0x${string}`; agentId: number | null; score: number; reviews: number;
  services: { endpoint: string; description: string; price: string }[];
}
