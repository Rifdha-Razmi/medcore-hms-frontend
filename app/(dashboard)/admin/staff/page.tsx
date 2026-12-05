import { Suspense } from "react";
import type { Metadata } from "next";
import { StaffPage } from "@/components/modules/admin/admin-config";

export const metadata: Metadata = { title: "Staff" };
export default function Page() {
  return (
    <Suspense>
      <StaffPage />
    </Suspense>
  );
}
