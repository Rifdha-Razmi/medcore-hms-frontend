import { Suspense } from "react";
import type { Metadata } from "next";
import { BillingConfigPage } from "@/components/modules/admin/admin-config";

export const metadata: Metadata = { title: "Billing configuration" };
export default function Page() {
  return (
    <Suspense>
      <BillingConfigPage />
    </Suspense>
  );
}
