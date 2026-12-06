import { Suspense } from "react";
import type { Metadata } from "next";
import { InvoiceList } from "@/components/modules/billing/invoice-list";

export const metadata: Metadata = { title: "Invoices" };
export default function Page() {
  return (
    <Suspense>
      <InvoiceList />
    </Suspense>
  );
}
