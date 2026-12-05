import { Suspense } from "react";
import type { Metadata } from "next";
import { OtpVerify } from "@/components/modules/auth/otp-verify";

export const metadata: Metadata = { title: "Verify phone" };

export default function VerifyPhonePage() {
  return (
    <Suspense>
      <OtpVerify channel="PHONE" />
    </Suspense>
  );
}
