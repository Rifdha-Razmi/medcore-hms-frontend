import { Suspense } from "react";
import type { Metadata } from "next";
import { AccountsDashboard } from "@/components/modules/accounts/accounts-views";

export const metadata: Metadata = { title: "Finance" };
export default function Page() {
  return (
    <Suspense>
      <AccountsDashboard />
    </Suspense>
  );
}
