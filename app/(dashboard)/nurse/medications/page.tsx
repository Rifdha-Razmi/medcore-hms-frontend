import type { Metadata } from "next";
import { NurseMedicationsPage } from "@/components/modules/nurse/nurse-views";

export const metadata: Metadata = { title: "Medication administration" };
export default function Page() {
  return <NurseMedicationsPage />;
}
