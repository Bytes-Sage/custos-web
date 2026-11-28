import type { Metadata } from "next";
import { ClientOnly } from "@/components/client-only";
import { ActivityScreen } from "@/components/activity/activity-screen";

export const metadata: Metadata = { title: "Activity" };

export default function Page() {
  return <ClientOnly><ActivityScreen /></ClientOnly>;
}
