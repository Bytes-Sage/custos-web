"use client";
import { useState } from "react";
import { usePublicClient, useReadContracts, useWriteContract } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { custosVaultAbi } from "./abi";
import { VAULT } from "./chain";
import { CHAIN_ID } from "./env";
import { explainError } from "./errors";
import { toast } from "@/components/toast";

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
    ],
    query: { refetchInterval: 8_000 },
  });
  const d = q.data;
  return {
    ...q,
    vault: d && {
      balance: d[0], frozen: d[1], maxPerPayment: d[2], maxPerDay: d[3], remainingToday: d[4],
      expiry: Number(d[5]), minSellerScore: Number(d[6]), nonce: d[7], hasRules: d[8] !== ZERO, agent: d[9],
    },
  };
}

type OwnerCall = "freeze" | "unfreeze";

/** Owner-only calls, signed in the injected wallet. The agent service never makes these. */
export function useVaultActions() {
  const write = useWriteContract();
  const client = usePublicClient({ chainId: CHAIN_ID });
  const queries = useQueryClient();
  const [pending, setPending] = useState<null | "wallet" | "chain">(null);

  async function run(functionName: OwnerCall, done: string) {
    if (!client || pending) return;
    setPending("wallet");
    try {
      const hash = await write.mutateAsync({ ...vault, functionName });
      setPending("chain");
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("The transaction was reverted.");
      await queries.invalidateQueries({ queryKey: ["readContracts"] });
      toast("ok", done, "Saved on chain");
    } catch (e) {
      const message = (e as Error).message;
      const reason = /user rejected|denied/i.test(message)
        ? "You cancelled in your wallet. Nothing changed."
        : explainError(e)?.message ?? message.split("\n")[0];
      toast("block", `${functionName}() didn’t go through`, reason);
    } finally {
      setPending(null);
    }
  }

  return { pending, freeze: () => run("freeze", "Vault frozen"), unfreeze: () => run("unfreeze", "Vault unfrozen") };
}
