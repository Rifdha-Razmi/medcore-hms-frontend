import { describe, expect, it } from "vitest";
import type { ErrorEvent } from "@sentry/nextjs";
import { sentryOptions } from "@/lib/sentry-options";
import { report, setMonitoringUser } from "@/lib/monitoring";
import { Role } from "@/types";

describe("Sentry setup (PRD §04/§10)", () => {
  it("stays disabled when no DSN is configured", () => {
    expect(sentryOptions.enabled).toBe(false);
    expect(sentryOptions.sendDefaultPii).toBe(false);
  });

  it("strips request bodies, cookies, query strings and user details before sending", () => {
    const event = {
      request: {
        url: "https://app/patients/1?search=Arjun",
        data: { diagnosis: "x" },
        cookies: { a: "b" },
        query_string: "search=Arjun",
      },
      user: { id: "u1", email: "patient@example.com", username: "Arjun" },
    } as unknown as ErrorEvent;
    const out = sentryOptions.beforeSend(event)!;
    expect(out.request).toEqual({ url: "https://app/patients/1" });
    expect(out.user).toEqual({ id: "u1" });
  });

  it("removes query strings from breadcrumbs and drops console breadcrumbs", () => {
    expect(
      sentryOptions.beforeBreadcrumb({ category: "console", message: "Arjun Nair" }),
    ).toBeNull();
    expect(
      sentryOptions.beforeBreadcrumb({
        category: "navigation",
        data: { from: "/patients?search=Arjun", to: "/patients/p1?tab=labs" },
      }),
    ).toEqual({ category: "navigation", data: { from: "/patients", to: "/patients/p1" } });
    expect(
      sentryOptions.beforeBreadcrumb({
        category: "fetch",
        data: { url: "/api/search?q=CC-240100", method: "GET" },
      })?.data,
    ).toEqual({
      url: "/api/search",
      method: "GET",
    });
  });

  it("report() and setMonitoringUser() are safe to call without a DSN", () => {
    expect(() => report(new Error("boom"), { where: "test" })).not.toThrow();
    expect(() =>
      setMonitoringUser({ id: "u1", role: Role.DOCTOR, hospitalId: "h1" }),
    ).not.toThrow();
    expect(() => setMonitoringUser(null)).not.toThrow();
  });
});
