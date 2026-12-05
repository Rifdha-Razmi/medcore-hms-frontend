import type { Metadata } from "next";
import { NurseDashboard } from "@/components/modules/nurse/nurse-views";

export const metadata: Metadata = { title: "Nursing station" };
export default function Page() {
  return <NurseDashboard />;
}
