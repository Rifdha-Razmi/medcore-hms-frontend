import { Suspense } from "react";
import type { Metadata } from "next";
import { PrescriptionQueue } from "@/components/modules/pharmacy/pharmacy-views";

export const metadata: Metadata = { title: "Prescription queue" };
export default function Page() {
  return (
    <Suspense>
      <PrescriptionQueue />
    </Suspense>
  );
}
