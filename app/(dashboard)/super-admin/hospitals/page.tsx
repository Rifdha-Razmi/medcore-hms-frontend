import { Suspense } from "react";
import type { Metadata } from "next";
import { HospitalsPage } from "@/components/modules/superadmin/super-admin-views";

export const metadata: Metadata = { title: "Hospitals" };
export default function Page() {
  return (
    <Suspense>
      <HospitalsPage />
    </Suspense>
  );
}
