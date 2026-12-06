import { Suspense } from "react";
import type { Metadata } from "next";
import { PharmacyDashboard } from "@/components/modules/pharmacy/pharmacy-views";

export const metadata: Metadata = { title: "Pharmacy" };
export default function Page() {
  return (
    <Suspense>
      <PharmacyDashboard />
    </Suspense>
  );
}
