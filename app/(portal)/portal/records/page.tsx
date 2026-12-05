import type { Metadata } from "next";
import { PortalRecords } from "@/components/modules/portal/portal-views";

export const metadata: Metadata = { title: "Medical records" };
export default function Page() {
  return <PortalRecords />;
}
