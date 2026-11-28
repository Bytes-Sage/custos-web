import Link from "next/link";
import { Logo } from "@/components/logo";

// Placeholder until the Landing screen is built (next step).
export default function Landing() {
  return (
    <main style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16 }}>
      <Logo size={56} />
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>Custos</h1>
      <Link href="/app">Launch app</Link>
    </main>
  );
}
