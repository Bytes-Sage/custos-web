"use client";
import { useState } from "react";
import { usePublicClient, useReadContracts, useWriteContract } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { custosVaultAbi } from "./abi";
import type { Address, Hex } from "viem";
import { VAULT } from "./chain";
import { CHAIN_ID } from "./env";
import { explainError, explainSendError } from "./errors";
import { toast } from "@/components/toast";

/** Plain-English names for toasts. */
const LABEL: Record<OwnerCall["functionName"], string> = { freeze: "Freeze", unfreeze: "Unfreeze", withdraw: "Withdraw", revokeMandate: "Revoke rules", setMandate: "Save rules" };

const vault = { address: VAULT, abi: custosVaultAbi, chainId: CHAIN_ID } as const;
const ZERO = `0x${"0".repeat(64)}`;

/** Everything the dashboard shows about the vault, read straight from the chain. */
export function useVaultState() {
  const q = useReadContracts({
    allowFailure: false,
    contracts: [
      { ...vault, functionName: "balance" }, { ...vault, functionName: "frozen" },
      { ...vault, functionName: "maxPerPayment" }, { ...vault, functionName: "maxPerDay" },
      { ...vault, functionName: "remainingToday" }, { ...vault, functionName: "expiry" },
      { ...vault, functionName: "minSellerScore" }, { ...vault, functionName: "nonce" },
      { ...vault, functionName: "mandateHash" }, { ...vault, functionName: "agent" },
      { ...vault, functionName: "sellersHash" }, { ...vault, functionName: "pqPublicKeyHash" },
      { ...vault, functionName: "token" },
    ],
    query: { refetchInterval: 8_000 },
  });
  const d = q.data;
  return {
    ...q,
    vault: d && {
      balance: d[0], frozen: d[1], maxPerPayment: d[2], maxPerDay: d[3], remainingToday: d[4],
      expiry: Number(d[5]), minSellerScore: Number(d[6]), nonce: d[7], hasRules: d[8] !== ZERO, agent: d[9],
      listMode: d[10] !== ZERO, pqKeyHash: d[11], token: d[12],
    },
  };
}

export interface MandateArgs {
  params: { maxPerPayment: bigint; maxPerDay: bigint; expiry: bigint; minSellerScore: number; nonce: bigint };
  sellers: readonly Address[];
  publicKey: Hex;
  signature: Hex;
}

type OwnerCall =
  | { functionName: "freeze" | "unfreeze" | "revokeMandate" }
  | { functionName: "withdraw"; args: readonly [bigint] }
  | { functionName: "setMandate"; args: readonly [MandateArgs["params"], readonly Address[], Hex, Hex] };

/** Owner-only calls, signed in the injected wallet. The agent service never makes these. */
export function useVaultActions() {
  const write = useWriteContract();
  const client = usePublicClient({ chainId: CHAIN_ID });
  const queries = useQueryClient();
  const [pending, setPending] = useState<null | "wallet" | "chain">(null);

  /** Returns the transaction hash once it is mined, or undefined if it did not go through. */
  async function run(call: OwnerCall, done: string): Promise<Hex | undefined> {
    if (!client || pending) return;
    setPending("wallet");
    try {
      const hash = await write.mutateAsync({ ...vault, ...call } as Parameters<typeof write.mutateAsync>[0]);
      setPending("chain");
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("The transaction was reverted.");
      await Promise.all(["readContracts", "readContract", "mandate"].map((key) => queries.invalidateQueries({ queryKey: [key] })));
      toast("ok", done, "Saved on chain");
      return hash;
    } catch (e) {
      const message = (e as Error).message;
      const reason = /user rejected|denied/i.test(message)
        ? "You cancelled in your wallet. Nothing changed."
        : explainError(e)?.message ?? explainSendError(e) ?? message.split("\n")[0];
      toast("block", `${LABEL[call.functionName]} didn’t go through`, reason);
    } finally {
      setPending(null);
    }
  }

  return {
    pending,
    freeze: () => run({ functionName: "freeze" }, "Vault frozen"),
    unfreeze: () => run({ functionName: "unfreeze" }, "Vault unfrozen"),
    withdraw: (amount: bigint) => run({ functionName: "withdraw", args: [amount] }, "Funds withdrawn"),
    revoke: () => run({ functionName: "revokeMandate" }, "Rules revoked"),
    setMandate: (m: MandateArgs) => run({ functionName: "setMandate", args: [m.params, m.sellers, m.publicKey, m.signature] }, "Rules saved"),
  };
}
