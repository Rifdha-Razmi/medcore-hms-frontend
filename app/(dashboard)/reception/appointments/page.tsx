import { Suspense } from "react";
import type { Metadata } from "next";
import { ReceptionAppointments } from "@/components/modules/reception/reception-appointments";

export const metadata: Metadata = { title: "Appointments" };
export default function Page() {
  return (
    <Suspense>
      <ReceptionAppointments />
    </Suspense>
  );
}
