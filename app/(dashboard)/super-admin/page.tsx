import { Suspense } from "react";
import type { Metadata } from "next";
import { SuperAdminDashboard } from "@/components/modules/superadmin/super-admin-views";

export const metadata: Metadata = { title: "Platform overview" };
export default function Page() {
  return (
    <Suspense>
      <SuperAdminDashboard />
    </Suspense>
  );
}
