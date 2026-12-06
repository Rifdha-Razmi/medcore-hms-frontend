import { Suspense } from "react";
import type { Metadata } from "next";
import { OnboardHospital } from "@/components/modules/superadmin/super-admin-views";

export const metadata: Metadata = { title: "Onboard hospital" };
export default function Page() {
  return (
    <Suspense>
      <OnboardHospital />
    </Suspense>
  );
}
