import { Suspense } from "react";
import type { Metadata } from "next";
import { ReportsPage } from "@/components/modules/accounts/accounts-views";

export const metadata: Metadata = { title: "Financial reports" };
export default function Page() {
  return (
    <Suspense>
      <ReportsPage />
    </Suspense>
  );
}
