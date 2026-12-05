/**
 * Error monitoring with Sentry (PRD §04 / §10 — "set up Sentry from day one").
 * The SDK is initialised in instrumentation-client.ts / instrumentation.ts and captures
 * unhandled errors and promise rejections automatically. Use `report()` for errors we
 * catch ourselves (error boundaries, failed mutations) so they are not lost.
 */
import * as Sentry from "@sentry/nextjs";
import type { Role } from "@/types";

export function report(error: unknown, context?: Record<string, unknown>) {
  if (process.env.NODE_ENV === "development") console.error("[medcore]", error, context ?? "");
  Sentry.captureException(error, context ? { extra: context } : undefined);
}

/** Tags errors with who hit them — id, role and tenant only, never name/email (patient privacy). */
export function setMonitoringUser(
  user: { id: string; role: Role; hospitalId: string | null } | null,
) {
  if (!user) {
    Sentry.setUser(null);
    return;
  }
  Sentry.setUser({ id: user.id });
  Sentry.setTag("role", user.role);
  Sentry.setTag("hospitalId", user.hospitalId ?? "platform");
}
