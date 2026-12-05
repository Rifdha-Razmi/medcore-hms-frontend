"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { TextField } from "@/components/shared/form-fields";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type ResetPasswordInput,
} from "@/lib/validators/auth";
import { useForgotPassword, useResetPassword } from "@/services/auth";
import { errorMessage } from "@/lib/api-client";
import { AuthHeading } from "./auth-heading";
import { PasswordInput, PasswordStrength } from "./password-input";

export function ForgotPasswordForm() {
  const mutation = useForgotPassword();
  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const email = form.watch("email");

  if (mutation.isSuccess) {
    return (
      <>
        <span className="bg-success/10 text-success mb-4 flex size-11 items-center justify-center rounded-full">
          <MailCheck className="size-5" />
        </span>
        <AuthHeading
          title="Check your inbox"
          description={`If an account exists for ${email}, we've sent a link to reset your password. It expires in 30 minutes.`}
        />
        <Link
          href="/login"
          className="text-muted-foreground hover:text-foreground mt-6 inline-flex items-center gap-1 text-sm"
        >
          <ArrowLeft className="size-4" /> Back to sign in
        </Link>
      </>
    );
  }

  return (
    <>
      <AuthHeading
        title="Reset your password"
        description="Enter the email you use for MedCore and we'll send you a reset link."
      />
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit((v) => mutation.mutate(v))}
          className="space-y-4"
          noValidate
        >
          <TextField
            control={form.control}
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
          />
          {mutation.error && (
            <p className="text-destructive text-sm">{errorMessage(mutation.error)}</p>
          )}
          <Button type="submit" className="w-full" size="lg" disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="animate-spin" />}
            Send reset link
          </Button>
        </form>
      </Form>
      <Link
        href="/login"
        className="text-muted-foreground hover:text-foreground mt-6 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" /> Back to sign in
      </Link>
    </>
  );
}

export function ResetPasswordForm() {
  const sp = useSearchParams();
  const router = useRouter();
  const mutation = useResetPassword();
  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  const token = sp.get("token") ?? "";
  const email = sp.get("email") ?? "";
  const password = form.watch("password");

  return (
    <>
      <AuthHeading title="Choose a new password" />
      {!token && (
        <p className="bg-destructive/10 text-destructive mb-4 rounded-md p-3 text-sm">
          This reset link is missing its token.
        </p>
      )}
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit((v) =>
            mutation.mutate(
              { token, email, password: v.password },
              {
                onSuccess: (r) => {
                  toast.success(r.message ?? "Password updated");
                  router.push("/login");
                },
              },
            ),
          )}
          className="space-y-4"
          noValidate
        >
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New password</FormLabel>
                <FormControl>
                  <PasswordInput {...field} autoComplete="new-password" />
                </FormControl>
                <PasswordStrength value={password} />
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirm new password</FormLabel>
                <FormControl>
                  <PasswordInput {...field} autoComplete="new-password" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {mutation.error && (
            <p className="text-destructive text-sm">{errorMessage(mutation.error)}</p>
          )}
          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={mutation.isPending || !token}
          >
            {mutation.isPending && <Loader2 className="animate-spin" />}
            Update password
          </Button>
        </form>
      </Form>
    </>
  );
}
