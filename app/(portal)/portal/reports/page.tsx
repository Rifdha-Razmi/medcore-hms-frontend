import type { Metadata } from "next";
import { PortalReports } from "@/components/modules/portal/portal-views";

export const metadata: Metadata = { title: "Lab reports" };
export default function Page() {
  return <PortalReports />;
}
