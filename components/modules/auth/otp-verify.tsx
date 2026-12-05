"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, MailCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useResendOtp, useVerifyEmail, useVerifyPhone } from "@/services/auth";
import { errorMessage } from "@/lib/api-client";
import { otpSchema } from "@/lib/validators/auth";
import { AuthHeading } from "./auth-heading";
import { OtpInput } from "./otp-input";

export function OtpVerify({ channel }: { channel: "EMAIL" | "PHONE" }) {
  const sp = useSearchParams();
  const router = useRouter();
  const email = sp.get("email") ?? "";
  const phone = sp.get("phone");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(30);
  const verifyEmail = useVerifyEmail();
  const verifyPhone = useVerifyPhone();
  const resend = useResendOtp();
  const mutation = channel === "EMAIL" ? verifyEmail : verifyPhone;
  const invalid = !!mutation.error;

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submit = () => {
    if (!otpSchema.safeParse({ code }).success) return;
    if (channel === "EMAIL") {
      verifyEmail.mutate(
        { email, code },
        {
          onSuccess: (r) => {
            toast.success("Email verified");
            const p = (r.data as { phone?: string }).phone ?? "";
            router.push(
              `/verify-phone?email=${encodeURIComponent(email)}&phone=${encodeURIComponent(p)}`,
            );
          },
        },
      );
    } else {
      verifyPhone.mutate(
        { email, code },
        {
          onSuccess: () => {
            toast.success("Phone verified — you can sign in now");
            router.push("/login");
          },
        },
      );
    }
  };

  const Icon = channel === "EMAIL" ? MailCheck : Smartphone;
  return (
    <>
      <span className="bg-primary/10 text-primary mb-4 flex size-11 items-center justify-center rounded-full">
        <Icon className="size-5" />
      </span>
      <AuthHeading
        title={channel === "EMAIL" ? "Verify your email" : "Verify your phone"}
        description={
          <>
            Enter the 6-digit code we sent to{" "}
            <span className="text-foreground font-medium">
              {channel === "EMAIL" ? email : phone || "your phone"}
            </span>
            .
          </>
        }
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="space-y-4"
      >
        <OtpInput value={code} onChange={setCode} invalid={invalid} disabled={mutation.isPending} />
        {mutation.error && (
          <p role="alert" className="text-destructive text-sm">
            {errorMessage(mutation.error)}
          </p>
        )}
        <Button
          type="submit"
          className="w-full"
          size="lg"
          disabled={code.length !== 6 || mutation.isPending}
        >
          {mutation.isPending && <Loader2 className="animate-spin" />}
          Verify
        </Button>
      </form>
      <div className="mt-5 flex items-center justify-between text-sm">
        <Button
          variant="link"
          className="h-auto p-0"
          disabled={cooldown > 0 || resend.isPending}
          onClick={() =>
            resend.mutate({ email, purpose: channel }, { onSuccess: () => setCooldown(30) })
          }
        >
          {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
        </Button>
        {channel === "PHONE" && (
          <Link href="/login" className="text-muted-foreground hover:text-foreground">
            Skip for now
          </Link>
        )}
      </div>
    </>
  );
}
