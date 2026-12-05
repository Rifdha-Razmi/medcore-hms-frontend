"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Activity } from "lucide-react";
import { ROLE_HOME } from "@/constants/roles";
import { ROUTE_ACCESS } from "@/constants/routes";
import { refreshAccessToken, setSessionHint } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";
import { useRealtime } from "@/hooks/use-realtime";
import { setMonitoringUser } from "@/lib/monitoring";

/**
 * Restores the session on first load: the access token lives only in memory, so after a
 * reload we exchange the httpOnly refresh cookie for a new one (POST /auth/refresh).
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const setStatus = useAuthStore((s) => s.setStatus);
  const router = useRouter();
  const pathname = usePathname();
  useRealtime();

  useEffect(() => {
    if (status !== "idle") return;
    setStatus("loading");
    refreshAccessToken().then((token) => {
      if (!token) {
        useAuthStore.getState().clear();
        setSessionHint(null);
        router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      }
    });
  }, [status, setStatus, router, pathname]);

  useEffect(() => {
    if (status === "unauthenticated") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname]);

  useEffect(() => {
    setMonitoringUser(user ? { id: user.id, role: user.role, hospitalId: user.hospitalId } : null);
  }, [user]);

  // Client-side route guard (mirrors middleware.ts with the verified role).
  useEffect(() => {
    if (!user) return;
    const rule = ROUTE_ACCESS.find(
      (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`),
    );
    if (rule && !rule.roles.includes(user.role)) router.replace(ROLE_HOME[user.role]);
  }, [user, pathname, router]);

  if (status !== "authenticated" || !user) {
    return (
      <div className="bg-background flex min-h-dvh items-center justify-center" aria-busy="true">
        <div className="text-muted-foreground flex flex-col items-center gap-3">
          <span className="bg-primary text-primary-foreground flex size-11 animate-pulse items-center justify-center rounded-xl">
            <Activity className="size-5" />
          </span>
          <p className="text-sm">Restoring your session…</p>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
