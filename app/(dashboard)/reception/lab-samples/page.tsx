import { Suspense } from "react";
import type { Metadata } from "next";
import { LabSamples } from "@/components/modules/reception/lab-samples";

export const metadata: Metadata = { title: "Sample collection" };
export default function Page() {
  return (
    <Suspense>
      <LabSamples />
    </Suspense>
  );
}
