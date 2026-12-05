"use client";

import { useAuthStore } from "@/store/auth-store";

/** Convenience accessor for the current session. */
export function useAuth() {
  const user = useAuthStore((s) => s.user);
  const status = useAuthStore((s) => s.status);
  const hasRole = useAuthStore((s) => s.hasRole);
  const can = useAuthStore((s) => s.can);
  return { user, status, isAuthenticated: status === "authenticated", hasRole, can };
}
