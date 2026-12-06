import { Suspense } from "react";
import type { Metadata } from "next";
import { GlobalAnalytics } from "@/components/modules/superadmin/super-admin-views";

export const metadata: Metadata = { title: "Global analytics" };
export default function Page() {
  return (
    <Suspense>
      <GlobalAnalytics />
    </Suspense>
  );
}
