import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { RevenueReport } from "@/components/modules/accounts/revenue-report";

export const metadata: Metadata = { title: "Analytics" };
export default function Page() {
  return (
    <div>
      <PageHeader title="Hospital analytics" />
      <RevenueReport />
    </div>
  );
}
