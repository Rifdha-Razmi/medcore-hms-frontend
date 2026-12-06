import { AppShell } from "@/components/layout/app-shell";

/** Patient self-service portal — same shell, patient navigation (PRD §09). */
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
