// Copied from custos-backend/shared/src/format.ts by scripts/sync-backend.mjs. Do not edit.
import { formatUnits, parseUnits } from "viem";

export const USD8_DECIMALS = 6;
/** 500000000n -> "500.00" */
export const fmtUSD8 = (v: bigint) => Number(formatUnits(v, USD8_DECIMALS)).toFixed(2);
export const parseUSD8 = (s: string | number) => parseUnits(String(s), USD8_DECIMALS);
