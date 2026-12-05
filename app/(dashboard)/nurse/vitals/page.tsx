import type { Metadata } from "next";
import { NurseVitalsPage } from "@/components/modules/nurse/nurse-views";

export const metadata: Metadata = { title: "Record vitals" };
export default function Page() {
  return <NurseVitalsPage />;
}
