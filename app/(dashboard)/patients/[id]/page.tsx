import type { Metadata } from "next";
import { PatientChart } from "@/components/modules/patients/patient-chart";

export const metadata: Metadata = { title: "Patient chart" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PatientChart patientId={id} />;
}
