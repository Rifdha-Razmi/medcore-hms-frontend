import type { Metadata } from "next";
import { WardManagementPage } from "@/components/modules/nurse/nurse-views";

export const metadata: Metadata = { title: "Ward management" };
export default function Page() {
  return <WardManagementPage />;
}
