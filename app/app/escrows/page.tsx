import type { Metadata } from "next";
import { ClientOnly } from "@/components/client-only";
import { EscrowsScreen } from "@/components/escrows/escrows-screen";

export const metadata: Metadata = { title: "Escrows" };

export default function Page() {
  return <ClientOnly><EscrowsScreen /></ClientOnly>;
}
