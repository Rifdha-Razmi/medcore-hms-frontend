import type { Metadata } from "next";
import { AdminDashboard } from "@/components/modules/admin/admin-dashboard";

export const metadata: Metadata = { title: "Hospital dashboard" };
export default function Page() {
  return <AdminDashboard />;
}
