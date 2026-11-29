"use client";
import { useMemo, useSyncExternalStore } from "react";
import { buildPayments } from "./payments";
import { useQuery } from "@tanstack/react-query";
import { useBlock, useConnection, useReadContract, useTransactionReceipt } from "wagmi";
import { custosVaultAbi } from "./abi";
import { agentGet, type Activity, type EscrowRow, type MandateStatus, type SellerInfo } from "./api";
import { VAULT } from "./chain";
import { CHAIN_ID } from "./env";

export const useMandate = () =>
  useQuery({ queryKey: ["mandate"], queryFn: () => agentGet<MandateStatus>("/mandate"), refetchInterval: 30_000 });

export const useEscrows = () =>
  useQuery({ queryKey: ["escrows"], queryFn: () => agentGet<EscrowRow[]>("/escrows"), refetchInterval: 10_000 });

/** The vault owner, read from the chain. */
export const useOwner = () => useReadContract({ address: VAULT, abi: custosVaultAbi, functionName: "owner", chainId: CHAIN_ID });

const noop = () => () => {};

/** The connected wallet and what it is allowed to do. */
export function useWallet() {
  const { address, chainId, status } = useConnection();
  const { data: owner } = useOwner();
  // A remembered wallet can reconnect before the page has taken over from the server-drawn HTML,
  // so report it only after that.
  const inBrowser = useSyncExternalStore(noop, () => true, () => false);
  const connected = inBrowser && status === "connected" && !!address;
  return {
    address, connected,
    connecting: status === "connecting",
    wrongNetwork: connected && chainId !== CHAIN_ID,
    isOwner: connected && !!owner && address.toLowerCase() === owner.toLowerCase(),
    owner,
  };
}

/** When the live mandate was saved (unix seconds), from the block of its MandateSet transaction. */
export function useMandateSetAt(setInTx?: `0x${string}`) {
  const receipt = useTransactionReceipt({ hash: setInTx, chainId: CHAIN_ID, query: { enabled: !!setInTx } });
  const block = useBlock({ blockNumber: receipt.data?.blockNumber, chainId: CHAIN_ID, query: { enabled: !!receipt.data } });
  return receipt.data && block.data ? Number(block.data.timestamp) : undefined;
}

// One shared 30 s clock. `null` while pre-rendering, so server and browser markup match.
let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function subscribe(cb: () => void) {
  now = Date.now();
  listeners.add(cb);
  timer ??= setInterval(() => { now = Date.now(); listeners.forEach((l) => l()); }, 30_000);
  return () => {
    listeners.delete(cb);
    if (!listeners.size) { clearInterval(timer); timer = undefined; }
  };
}
export const useNow = () => useSyncExternalStore<number | null>(subscribe, () => now, () => null);

/** The agent's audit log, newest first. */
export const useActivity = () =>
  useQuery({ queryKey: ["activity"], queryFn: () => agentGet<Activity[]>("/activity"), refetchInterval: 15_000 });

/** Sellers as described by their agent cards, with live scores. */
export const useSellers = () =>
  useQuery({ queryKey: ["sellers"], queryFn: () => agentGet<SellerInfo[]>("/sellers"), refetchInterval: 30_000 });

// A one-second clock for countdowns. `null` while pre-rendering.
let second = Date.now();
const secondListeners = new Set<() => void>();
let secondTimer: ReturnType<typeof setInterval> | undefined;
function subscribeSecond(cb: () => void) {
  second = Date.now();
  secondListeners.add(cb);
  secondTimer ??= setInterval(() => { second = Date.now(); secondListeners.forEach((l) => l()); }, 1000);
  return () => {
    secondListeners.delete(cb);
    if (!secondListeners.size) { clearInterval(secondTimer); secondTimer = undefined; }
  };
}
export const useSecond = () => useSyncExternalStore<number | null>(subscribeSecond, () => second, () => null);

/** Escrows, log and sellers merged into one list of payment attempts. */
export function usePayments() {
  const activity = useActivity();
  const escrows = useEscrows();
  const sellers = useSellers();
  const payments = useMemo(
    () => buildPayments(activity.data ?? [], escrows.data ?? [], sellers.data ?? []),
    [activity.data, escrows.data, sellers.data],
  );
  const error = activity.error ?? escrows.error;
  return {
    payments, sellers,
    loaded: !!activity.data && !!escrows.data,
    error,
    retry: () => { void activity.refetch(); void escrows.refetch(); },
  };
}
