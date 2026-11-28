import type { Metadata } from "next";
import { Pending } from "@/components/pending";

export const metadata: Metadata = { title: "Run Agent" };

export default function Page() {
  return <Pending screen="Run Agent" />;
}
