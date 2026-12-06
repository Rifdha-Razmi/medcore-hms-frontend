import { Suspense } from "react";
import type { Metadata } from "next";
import { DoctorsPage } from "@/components/modules/admin/admin-config";

export const metadata: Metadata = { title: "Doctors" };
export default function Page() {
  return (
    <Suspense>
      <DoctorsPage />
    </Suspense>
  );
}
