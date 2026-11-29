// NEXT_PUBLIC_* values are inlined at build time, so each must be written out in full.
export const AGENT_API = process.env.NEXT_PUBLIC_AGENT_API ?? "http://localhost:4000";
export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL ?? "https://rpc-test.qday.info";
export const CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? 44005);
export const EXPLORER = process.env.NEXT_PUBLIC_EXPLORER ?? "https://explorer-test.qday.info";
