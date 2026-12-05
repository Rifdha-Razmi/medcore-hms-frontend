import type { Metadata } from "next";
import { PortalAppointments } from "@/components/modules/portal/portal-views";

export const metadata: Metadata = { title: "Appointments" };
export default async function Page({ searchParams }: { searchParams: Promise<{ book?: string }> }) {
  const sp = await searchParams;
  return <PortalAppointments initialBook={sp.book === "1"} />;
}
