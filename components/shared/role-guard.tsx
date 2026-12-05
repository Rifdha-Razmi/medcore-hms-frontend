"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ROLE_HOME } from "@/constants/roles";
import { useAuth } from "@/hooks/use-auth";
import type { Permission, Role } from "@/types";

/** Client-side guard — hides UI a role cannot use. The API enforces the real RBAC. */
export function RoleGuard({
  roles,
  permission,
  children,
  fallback,
}: {
  roles?: Role[];
  permission?: Permission;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const { user, hasRole, can } = useAuth();
  if (!user) return null;
  const allowed = (!roles || hasRole(...roles)) && (!permission || can(permission));
  if (allowed) return <>{children}</>;
  if (fallback !== undefined) return <>{fallback}</>;
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <span className="bg-critical/10 text-critical flex size-12 items-center justify-center rounded-full">
        <ShieldAlert className="size-6" />
      </span>
      <h2 className="mt-4 text-lg font-semibold">Access restricted</h2>
      <p className="text-muted-foreground mt-1 max-w-sm text-sm">
        Your role doesn&apos;t have access to this page.
      </p>
      <Button asChild className="mt-5">
        <Link href={ROLE_HOME[user.role]}>Go to my dashboard</Link>
      </Button>
    </div>
  );
}

/** Renders children only when the user has the permission. */
export function Can({
  permission,
  children,
}: {
  permission: Permission;
  children: React.ReactNode;
}) {
  const { can } = useAuth();
  return can(permission) ? <>{children}</> : null;
}
