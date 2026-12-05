import type { Metadata } from "next";
import { ReceptionDashboard } from "@/components/modules/reception/reception-dashboard";

export const metadata: Metadata = { title: "Front desk" };
export default function Page() {
  return <ReceptionDashboard />;
}
