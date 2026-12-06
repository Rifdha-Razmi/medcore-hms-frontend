import { Suspense } from "react";
import type { Metadata } from "next";
import { DoctorAppointments } from "@/components/modules/doctor/doctor-appointments";

export const metadata: Metadata = { title: "Appointments" };
export default function Page() {
  return (
    <Suspense>
      <DoctorAppointments />
    </Suspense>
  );
}
