import type { Metadata } from "next";
import { RegisterForm } from "@/components/modules/auth/register-form";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return <RegisterForm />;
}
