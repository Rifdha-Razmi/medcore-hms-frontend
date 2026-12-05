import { Suspense } from "react";
import type { Metadata } from "next";
import { PatientList } from "@/components/modules/patients/patient-list";

export const metadata: Metadata = { title: "Patients" };
export default function Page() {
  return (
    <Suspense>
      <PatientList />
    </Suspense>
  );
}
