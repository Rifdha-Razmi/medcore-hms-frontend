import { Suspense } from "react";
import type { Metadata } from "next";
import { OtpVerify } from "@/components/modules/auth/otp-verify";

export const metadata: Metadata = { title: "Verify email" };

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <OtpVerify channel="EMAIL" />
    </Suspense>
  );
}
