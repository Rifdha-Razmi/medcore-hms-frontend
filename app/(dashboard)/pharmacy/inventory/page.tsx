import { Suspense } from "react";
import type { Metadata } from "next";
import { InventoryPage } from "@/components/modules/pharmacy/pharmacy-views";

export const metadata: Metadata = { title: "Inventory" };
export default function Page() {
  return (
    <Suspense>
      <InventoryPage />
    </Suspense>
  );
}
