import { Suspense } from "react";
import type { Metadata } from "next";
import { AuditLogPage } from "@/components/modules/admin/audit-log-table";

export const metadata: Metadata = { title: "Audit log" };
export default function Page() {
  return (
    <Suspense>
      <AuditLogPage />
    </Suspense>
  );
}
