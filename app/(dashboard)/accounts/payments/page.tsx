import { Suspense } from "react";
import type { Metadata } from "next";
import { PaymentsPage } from "@/components/modules/accounts/accounts-views";

export const metadata: Metadata = { title: "Payments" };
export default function Page() {
  return (
    <Suspense>
      <PaymentsPage />
    </Suspense>
  );
}
