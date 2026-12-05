"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info, Loader2, LockKeyhole, Mail } from "lucide-react";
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
import { loginSchema, type LoginInput } from "@/lib/validators/auth";
import { useLogin } from "@/services/auth";
import { errorMessage } from "@/lib/api-client";
import { AuthHeading } from "./auth-heading";
import { PasswordInput } from "./password-input";

export function LoginForm() {
  const sp = useSearchParams();
  const login = useLogin(sp.get("next"));
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const reason = sp.get("reason");

  return (
    <>
      <AuthHeading title="Sign in" />
      {reason === "expired" && (
        <div
          role="status"
          className="border-warning/40 bg-warning/10 mb-4 flex items-start gap-2 rounded-md border p-3 text-sm"
        >
          <Info className="mt-0.5 size-4 shrink-0" /> Your session expired. Please sign in again.
        </div>
      )}
      {login.error && (
        <div
          role="alert"
          className="border-destructive/30 bg-destructive/10 text-destructive mb-4 rounded-md border p-3 text-sm"
        >
          {errorMessage(login.error)}
        </div>
      )}
      <Form {...form}>
        <form onSubmit={form.handleSubmit((v) => login.mutate(v))} className="space-y-4" noValidate>
          <TextField
            control={form.control}
            name="email"
            label="Email"
            type="email"
            autoComplete="username"
            placeholder="you@hospital.in"
            icon={<Mail />}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center justify-between">
                  <FormLabel>Password</FormLabel>
                  <Link
                    href="/forgot-password"
                    className="text-primary text-xs font-medium hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <FormControl>
                  <PasswordInput
                    {...field}
                    autoComplete="current-password"
                    icon={<LockKeyhole />}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" className="w-full" size="lg" disabled={login.isPending}>
            {login.isPending && <Loader2 className="animate-spin" />}
            Sign in
          </Button>
        </form>
      </Form>
      <p className="text-muted-foreground mt-6 text-center text-sm">
        New patient?{" "}
        <Link href="/register" className="text-primary font-medium hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
