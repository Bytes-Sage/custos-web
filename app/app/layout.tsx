import { AppShell } from "@/components/app-shell";

export default function Layout({ children }: LayoutProps<"/app">) {
  return <AppShell>{children}</AppShell>;
}
