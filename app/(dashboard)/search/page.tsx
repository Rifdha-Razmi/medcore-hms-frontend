import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchPage } from "@/components/modules/common/search-page";

export const metadata: Metadata = { title: "Search" };
export default function Page() {
  return (
    <Suspense>
      <SearchPage />
    </Suspense>
  );
}
