"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { FieldIcon } from "@/components/shared/form-fields";
import { cn } from "@/lib/utils";

export function PasswordInput({
  icon,
  ...props
}: React.ComponentProps<typeof Input> & { icon?: React.ReactNode }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      {icon && <FieldIcon>{icon}</FieldIcon>}
      <Input {...props} type={show ? "text" : "password"} className={cn("pr-10", icon && "pl-9")} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex w-10 items-center justify-center"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function PasswordStrength({ value }: { value: string }) {
  const checks = [/.{8,}/, /[A-Z]/, /[a-z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) =>
    r.test(value),
  ).length;
  const label = ["Too weak", "Too weak", "Weak", "Fair", "Good", "Strong"][checks];
  const color =
    checks <= 2
      ? "bg-critical"
      : checks === 3
        ? "bg-warning"
        : checks === 4
          ? "bg-info"
          : "bg-success";
  if (!value) return null;
  return (
    <div className="flex items-center gap-2" aria-live="polite">
      <div className="flex flex-1 gap-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <span key={i} className={`h-1 flex-1 rounded-full ${i < checks ? color : "bg-muted"}`} />
        ))}
      </div>
      <span className="text-muted-foreground text-[11px]">{label}</span>
    </div>
  );
}
