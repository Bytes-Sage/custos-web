"use client";
// Review history straight from the ERC-8004 reputation registry.
import { useReadContract } from "wagmi";
import { deployment } from "./chain";
import { CHAIN_ID } from "./env";

// Only this view is needed; the signature is IReputationRegistry.readAllFeedback in custos-backend.
const abi = [{
  type: "function", name: "readAllFeedback", stateMutability: "view",
  inputs: [
    { name: "agentId", type: "uint256" }, { name: "clientAddresses", type: "address[]" },
    { name: "tag1", type: "string" }, { name: "tag2", type: "string" }, { name: "includeRevoked", type: "bool" },
  ],
  outputs: [
    { name: "clients", type: "address[]" }, { name: "feedbackIndexes", type: "uint64[]" }, { name: "values", type: "int128[]" },
    { name: "valueDecimals", type: "uint8[]" }, { name: "tag1s", type: "string[]" }, { name: "tag2s", type: "string[]" },
    { name: "revokedStatuses", type: "bool[]" },
  ],
}] as const;

export interface Review { value: number; tag: string }

/** Score formula of CustosReputationAdapter: (sum + 150) / (reviews + 3). A new seller is 50. */
export const scoreAfter = (values: number[]) => Math.floor((values.reduce((a, b) => a + b, 0) + 150) / (values.length + 3));

/** Oldest first. Only feedback written by the Custos adapter counts. */
export function useReviews(agentId: number | null | undefined) {
  const q = useReadContract({
    address: deployment.ReputationRegistry as `0x${string}`, abi, functionName: "readAllFeedback", chainId: CHAIN_ID,
    args: [BigInt(agentId ?? 0), [deployment.CustosReputationAdapter as `0x${string}`], "custos", "", false],
    query: { enabled: !!agentId, refetchInterval: 20_000 },
  });
  const reviews: Review[] | undefined = q.data?.[2].map((v, i) => ({ value: Number(v), tag: q.data![5][i] }));
  return agentId ? reviews : [];
}
