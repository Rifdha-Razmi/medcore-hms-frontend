import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { PatientForm } from "@/components/modules/patients/patient-form";

export const metadata: Metadata = { title: "Register patient" };
export default function Page() {
  return (
    <div>
      <PageHeader title="Register patient" />
      <PatientForm />
    </div>
  );
}
