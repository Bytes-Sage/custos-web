"use client";
import { useMemo } from "react";
import { useActivity, useEscrows, useMandate, useNow, useSellers, useWallet } from "@/lib/hooks";
import { buildPayments, isSameDay } from "@/lib/payments";
import { useVaultState } from "@/lib/vault";
import { duration } from "@/lib/ui";

const DAY = 86_400_000;

export function useVaultScreen() {
  const chain = useVaultState();
  const mandate = useMandate();
  const activity = useActivity();
  const escrows = useEscrows();
  const sellers = useSellers();
  const now = useNow();
  const wallet = useWallet();

  const payments = useMemo(
    () => buildPayments(activity.data ?? [], escrows.data ?? [], sellers.data ?? []),
    [activity.data, escrows.data, sellers.data],
  );

  const v = chain.vault;
  const expired = !!v && !!now && v.expiry * 1000 <= now;
  const status = !v ? null
    : v.frozen ? { label: "Vault frozen", color: "var(--frozen)", sub: "Vault frozen — agent cannot pay. Unfreeze when you are ready." }
    : !v.hasRules ? { label: "No active rules", color: "var(--refund)", sub: "The agent cannot pay until you sign and save new rules." }
    : expired ? { label: "Rules expired", color: "var(--refund)", sub: "The agent cannot pay until you sign and save new rules." }
    : { label: "Active · guarding", color: "var(--accent)", sub: "Every payment goes through escrow, checked against your limits and each seller’s on-chain score." };

  const spent = v ? (v.maxPerDay > v.remainingToday ? v.maxPerDay - v.remainingToday : BigInt(0)) : BigInt(0);
  const expiresIn = v && now && v.hasRules ? (expired ? "expired" : `in ${duration(v.expiry - now / 1000)}`) : "—";

  // The daily cap follows UTC days, like the contract.
  const untilReset = now ? 86_400 - Math.floor(now / 1000) % 86_400 : null;
  const resetsIn = untilReset === null ? "" : `Resets in ${Math.floor(untilReset / 3600)}h ${Math.floor((untilReset % 3600) / 60)}m`;
  const largestToday = payments
    .filter((p) => p.group !== "blocked" && now && Math.floor(p.ts / DAY) === Math.floor(now / DAY))
    .reduce((m, p) => (p.amount > m ? p.amount : m), BigInt(0));

  // Counts for the stat cards: today's number plus a bar for each of the last 7 days.
  const days = now ? Array.from({ length: 7 }, (_, i) => now - (6 - i) * DAY) : [];
  const perDay = (match: (p: (typeof payments)[number]) => boolean) =>
    days.map((d) => payments.filter((p) => match(p) && isSameDay(p.ts, d)).length);
  const loaded = !!activity.data && !!escrows.data;
  const stat = (label: string, color: string, counts: number[], value = counts.at(-1)) => ({
    label, color, value: loaded && value !== undefined ? String(value) : "—", counts,
  });
  const stats = [
    stat("Payments today", "var(--text)", perDay((p) => p.group !== "blocked")),
    stat("In escrow", "var(--escrow)", perDay((p) => p.group === "escrow"), payments.filter((p) => p.group === "escrow").length),
    stat("Refunded", "var(--refund)", perDay((p) => p.group === "refunded")),
    stat("Blocked", "var(--blocked)", perDay((p) => p.group === "blocked")),
  ];

  return { chain, v, mandate, activity, escrows, sellers, now, wallet, payments, status, spent, expiresIn, resetsIn, largestToday, stats, loaded };
}

export type VaultScreenData = ReturnType<typeof useVaultScreen>;
