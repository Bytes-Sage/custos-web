import { EXPLORER } from "./env";

/** 0x4565…3483 */
export const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export const txUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const addressUrl = (a: string) => `${EXPLORER}/address/${a}`;

/** "6 days", "5 hours", "12 minutes" */
export function duration(seconds: number) {
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (seconds >= 86_400) return unit(Math.floor(seconds / 86_400), "day");
  if (seconds >= 3_600) return unit(Math.floor(seconds / 3_600), "hour");
  return unit(Math.max(1, Math.floor(seconds / 60)), "minute");
}
