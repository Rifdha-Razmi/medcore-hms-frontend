import { Suspense } from "react";
import type { Metadata } from "next";
import { BedsPage } from "@/components/modules/admin/admin-config";

export const metadata: Metadata = { title: "Wards & beds" };
export default function Page() {
  return (
    <Suspense>
      <BedsPage />
    </Suspense>
  );
}
