import type { Metadata } from "next";
import { LabDashboard } from "@/components/modules/labtech/lab-views";

export const metadata: Metadata = { title: "Laboratory" };
export default function Page() {
  return <LabDashboard />;
}
