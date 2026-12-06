import { Suspense } from "react";
import type { Metadata } from "next";
import { ClaimsPage } from "@/components/modules/accounts/accounts-views";

export const metadata: Metadata = { title: "Insurance claims" };
export default function Page() {
  return (
    <Suspense>
      <ClaimsPage />
    </Suspense>
  );
}
