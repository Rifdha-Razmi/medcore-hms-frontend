import type { Metadata } from "next";
import { PrintView } from "@/components/modules/common/print-view";

export const metadata: Metadata = { title: "Prescription" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PrintView kind="prescription" id={id} />;
}
