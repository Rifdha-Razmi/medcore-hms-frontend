import type { Metadata } from "next";
import { PrintView } from "@/components/modules/common/print-view";

export const metadata: Metadata = { title: "Invoice" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PrintView kind="invoice" id={id} />;
}
