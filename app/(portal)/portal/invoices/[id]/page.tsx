import type { Metadata } from "next";
import { InvoiceDetail } from "@/components/modules/billing/invoice-detail";

export const metadata: Metadata = { title: "Invoice" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InvoiceDetail invoiceId={id} backHref="/portal/invoices" />;
}
