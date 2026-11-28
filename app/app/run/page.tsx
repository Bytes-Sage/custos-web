import type { Metadata } from "next";
import { ClientOnly } from "@/components/client-only";
import { RunScreen } from "@/components/run/run-screen";

export const metadata: Metadata = { title: "Run Agent" };

export default function Page() {
  return <ClientOnly><RunScreen /></ClientOnly>;
}
