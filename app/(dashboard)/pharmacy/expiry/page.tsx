import { Suspense } from "react";
import type { Metadata } from "next";
import { ExpiryTracker } from "@/components/modules/pharmacy/pharmacy-views";

export const metadata: Metadata = { title: "Expiry tracker" };
export default function Page() {
  return (
    <Suspense>
      <ExpiryTracker />
    </Suspense>
  );
}
