"use client";
// One shared SSE connection to the agent's GET /events.
// The stream can drop events: the agent fails to serialise `blocked` rows that carry bigint
// arguments and closes the connection. So GET /activity stays the source of truth and is
// re-read after every reconnect.
import { useEffect, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Activity } from "./api";
import { AGENT_API } from "./env";
import { fmtUSD8 } from "./format";
import { toast } from "@/components/toast";

interface StreamState { connected: boolean }
const IDLE: StreamState = { connected: false };

let state = IDLE;
let source: EventSource | undefined;
const stateListeners = new Set<() => void>();
const eventListeners = new Set<(a: Activity | null) => void>(); // null = (re)connected

function set(patch: Partial<StreamState>) {
  state = { ...state, ...patch };
  stateListeners.forEach((l) => l());
}

function listen(onEvent: (a: Activity | null) => void) {
  eventListeners.add(onEvent);
  if (!source) {
    source = new EventSource(`${AGENT_API}/events`);
    source.onopen = () => { set({ connected: true }); eventListeners.forEach((l) => l(null)); };
    source.onerror = () => set({ connected: false }); // EventSource retries by itself
    source.addEventListener("activity", (e) => {
      const a = JSON.parse((e as MessageEvent<string>).data) as Activity;
      eventListeners.forEach((l) => l(a));
    });
  }
  return () => {
    eventListeners.delete(onEvent);
    if (!eventListeners.size) { source?.close(); source = undefined; state = IDLE; }
  };
}

// A refused payment arrives as `blocked`, `blocked_onchain`, or both: announce it once.
let lastBlockToast = 0;

function announce(a: Activity) {
  const amount = a.amount ? `${fmtUSD8(BigInt(a.amount))} tUSD8` : "";
  const which = a.escrowId ? ` · escrow #${a.escrowId}` : "";
  if (a.kind === "confirmed" || a.kind === "released") toast("ok", "Payment released", `${amount}${which}`);
  else if (a.kind === "refunded" || a.kind === "rejected") toast("refund", "Refunded to vault", `${amount}${which}`);
  else if ((a.kind === "blocked" || a.kind === "blocked_onchain" || a.kind === "mandate_invalid") && a.ts - lastBlockToast > 15_000) {
    lastBlockToast = a.ts;
    toast("block", "Payment blocked", a.kind === "blocked" ? a.message : `${amount} did not move.`);
  }
}

/** Mounted once in the app shell: keeps every cached query current as events arrive. */
export function useStreamSync() {
  const client = useQueryClient();
  useEffect(() => listen((a) => {
    const refresh = (key: string) => void client.invalidateQueries({ queryKey: [key] }, { cancelRefetch: false });
    if (!a) refresh("activity");
    else client.setQueryData<Activity[]>(["activity"], (old) => (old && !old.some((x) => x.id === a.id) ? [a, ...old] : old));
    if (a) announce(a);
    ["escrows", "sellers", "readContracts", "readContract"].forEach(refresh);
  }), [client]);
}

const subscribe = (cb: () => void) => { stateListeners.add(cb); return () => void stateListeners.delete(cb); };
export const useStream = () => useSyncExternalStore(subscribe, () => state, () => IDLE);
