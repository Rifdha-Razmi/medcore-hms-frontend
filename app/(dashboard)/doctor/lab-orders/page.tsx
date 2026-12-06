import { Suspense } from "react";
import type { Metadata } from "next";
import { DoctorLabOrders } from "@/components/modules/doctor/doctor-lab-orders";

export const metadata: Metadata = { title: "Lab orders" };
export default function Page() {
  return (
    <Suspense>
      <DoctorLabOrders />
    </Suspense>
  );
}
