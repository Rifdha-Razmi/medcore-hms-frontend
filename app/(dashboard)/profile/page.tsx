import type { Metadata } from "next";
import { ProfilePage } from "@/components/modules/common/profile-page";

export const metadata: Metadata = { title: "Profile" };
export default function Page() {
  return <ProfilePage />;
}
