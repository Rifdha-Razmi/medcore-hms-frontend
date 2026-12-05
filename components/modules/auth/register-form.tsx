"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Label } from "@/components/ui/label";
import { SelectField, TextField } from "@/components/shared/form-fields";
import { registerSchema, type RegisterInput } from "@/lib/validators/auth";
import { useRegister } from "@/services/auth";
import { useHospitalDirectory } from "@/services/admin";
import { errorMessage } from "@/lib/api-client";
import { AuthHeading } from "./auth-heading";
import { PasswordInput, PasswordStrength } from "./password-input";

export function RegisterForm() {
  const router = useRouter();
  const register = useRegister();
  const hospitals = useHospitalDirectory();
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      dateOfBirth: "",
      gender: undefined as unknown as RegisterInput["gender"],
      hospitalId: "",
      password: "",
      confirmPassword: "",
      acceptTerms: false,
    },
  });
  const password = form.watch("password");

  const onSubmit = (v: RegisterInput) =>
    register.mutate(v, {
      onSuccess: (r) => {
        toast.success(r.message ?? "Account created");
        router.push(`/verify-email?email=${encodeURIComponent(v.email)}`);
      },
    });

  return (
    <>
      <AuthHeading title="Create your patient account" />
      {register.error && (
        <div
          role="alert"
          className="border-destructive/30 bg-destructive/10 text-destructive mb-4 rounded-md border p-3 text-sm"
        >
          {errorMessage(register.error)}
        </div>
      )}
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <TextField
              control={form.control}
              name="firstName"
              label="First name"
              autoComplete="given-name"
              required
            />
            <TextField
              control={form.control}
              name="lastName"
              label="Last name"
              autoComplete="family-name"
              required
            />
          </div>
          <TextField
            control={form.control}
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <TextField
              control={form.control}
              name="phone"
              label="Mobile"
              type="tel"
              placeholder="+91 98xxx xxxxx"
              autoComplete="tel"
              required
            />
            <TextField
              control={form.control}
              name="dateOfBirth"
              label="Date of birth"
              type="date"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <SelectField
              control={form.control}
              name="gender"
              label="Gender"
              required
              options={[
                { value: "FEMALE", label: "Female" },
                { value: "MALE", label: "Male" },
                { value: "OTHER", label: "Other" },
              ]}
            />
            <SelectField
              control={form.control}
              name="hospitalId"
              label="Hospital"
              required
              placeholder={hospitals.isLoading ? "Loading…" : "Select"}
              options={(hospitals.data ?? []).map((h) => ({
                value: h.id,
                label: `${h.name} — ${h.city}`,
              }))}
            />
          </div>
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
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
                <FormLabel>Confirm password</FormLabel>
                <FormControl>
                  <PasswordInput {...field} autoComplete="new-password" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="acceptTerms"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-start gap-2">
                  <Checkbox
                    id="terms"
                    checked={field.value}
                    onCheckedChange={(v) => field.onChange(!!v)}
                    className="mt-0.5"
                  />
                  <Label htmlFor="terms" className="text-muted-foreground leading-snug font-normal">
                    I consent to MedCore storing my health records for treatment and agree to the
                    privacy policy.
                  </Label>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" className="w-full" size="lg" disabled={register.isPending}>
            {register.isPending && <Loader2 className="animate-spin" />}
            Create account
          </Button>
        </form>
      </Form>
      <p className="text-muted-foreground mt-6 text-center text-sm">
        Already registered?{" "}
        <Link href="/login" className="text-primary font-medium hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
