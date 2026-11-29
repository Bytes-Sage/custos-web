import type { Metadata } from "next";
import { ClientOnly } from "@/components/client-only";
import { VaultScreen } from "@/components/vault/vault-screen";

export const metadata: Metadata = { title: "Vault" };

export default function Page() {
  return <ClientOnly><VaultScreen /></ClientOnly>;
}
