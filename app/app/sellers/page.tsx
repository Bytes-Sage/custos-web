import type { Metadata } from "next";
import { ClientOnly } from "@/components/client-only";
import { SellersScreen } from "@/components/sellers/sellers-screen";

export const metadata: Metadata = { title: "Sellers" };

export default function Page() {
  return <ClientOnly><SellersScreen /></ClientOnly>;
}
