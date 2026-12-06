import { Suspense } from "react";
import type { Metadata } from "next";
import { NotificationsPage } from "@/components/modules/common/notifications-page";

export const metadata: Metadata = { title: "Notifications" };
export default function Page() {
  return (
    <Suspense>
      <NotificationsPage />
    </Suspense>
  );
}
