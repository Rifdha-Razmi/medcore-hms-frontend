import { Suspense } from "react";
import type { Metadata } from "next";
import { PrescriptionList } from "@/components/modules/doctor/doctor-prescriptions";

export const metadata: Metadata = { title: "Prescriptions" };
export default function Page() {
  return (
    <Suspense>
      <PrescriptionList scope="patient" />
    </Suspense>
  );
}
