import { Suspense } from "react";
import type { Metadata } from "next";
import { LabWorklist } from "@/components/modules/labtech/lab-views";

export const metadata: Metadata = { title: "Test orders" };
export default function Page() {
  return (
    <Suspense>
      <LabWorklist />
    </Suspense>
  );
}
