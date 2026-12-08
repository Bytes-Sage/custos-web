import { createConfig, http, injected } from "wagmi";
import { defineChain, getAddress } from "viem";
import core from "./deployments/aevum.json";
import demo from "./deployments/aevum.demo.json";
import { CHAIN_ID, EXPLORER, RPC_URL } from "./env";

export const chain = defineChain({
  id: CHAIN_ID,
  name: CHAIN_ID === 44005 ? "QDay Aevum Testnet" : `Custos local (${CHAIN_ID})`,
  nativeCurrency: { name: "QDay", symbol: "tQDAY", decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
  blockExplorers: { default: { name: "Aevum Explorer", url: EXPLORER } },
  testnet: true,
});

/** Short network name used in the header pill. */
export const NETWORK_LABEL = CHAIN_ID === 44005 ? "Aevum Testnet" : "Local fork";

export const wagmiConfig = createConfig({
  chains: [chain],
  connectors: [injected()],
  transports: { [chain.id]: http(RPC_URL) },
  ssr: true,
});

/** Addresses from the copied deployment files (scripts/sync-backend.mjs).
 *  NEXT_PUBLIC_DEPLOYMENT (set by scripts/dev-fork.sh) overrides them with contracts deployed on the fork. */
export const deployment: typeof core = process.env.NEXT_PUBLIC_DEPLOYMENT
  ? { ...core, ...(JSON.parse(process.env.NEXT_PUBLIC_DEPLOYMENT) as Partial<typeof core>) }
  : core;
export const demoDeployment = demo;
export const VAULT = getAddress(process.env.NEXT_PUBLIC_VAULT ?? demo.vault);
/** ERC-8004 id of the demo agent. Both overrides are set by scripts/dev-fork.sh. */
export const AGENT_ID = Number(process.env.NEXT_PUBLIC_AGENT_ID ?? demo.agentId);
