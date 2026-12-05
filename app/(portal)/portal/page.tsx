import type { Metadata } from "next";
import { PortalHome } from "@/components/modules/portal/portal-views";

export const metadata: Metadata = { title: "My health" };
export default function Page() {
  return <PortalHome />;
}
