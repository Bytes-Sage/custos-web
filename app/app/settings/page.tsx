import type { Metadata } from "next";
import { ClientOnly } from "@/components/client-only";
import { SettingsScreen } from "@/components/settings/settings-screen";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <ClientOnly><SettingsScreen /></ClientOnly>;
}
