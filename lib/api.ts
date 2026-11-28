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
