import type { Metadata } from "next";
import { Pending } from "@/components/pending";

export const metadata: Metadata = { title: "Rules" };

export default function Page() {
  return <Pending screen="Rules" />;
}
