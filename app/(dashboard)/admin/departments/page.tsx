import { Suspense } from "react";
import type { Metadata } from "next";
import { DepartmentsPage } from "@/components/modules/admin/admin-config";

export const metadata: Metadata = { title: "Departments" };
export default function Page() {
  return (
    <Suspense>
      <DepartmentsPage />
    </Suspense>
  );
}
