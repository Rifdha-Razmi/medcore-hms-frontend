import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";

const stripQuery = (url: unknown) => (typeof url === "string" ? url.split("?")[0] : url);

/**
 * Shared Sentry options (PRD §04 / §10). Monitoring is switched on simply by setting
 * NEXT_PUBLIC_SENTRY_DSN — with no DSN the SDK stays disabled and sends nothing.
 *
 * Medical data must never leave the app: we send no default PII, drop request bodies,
 * cookies and query strings (searches contain patient names / MRNs), drop console
 * breadcrumbs, and keep only the user's id and role.
 */
export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN || undefined;

export const sentryOptions = {
  dsn: SENTRY_DSN,
  enabled: !!SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
  sendDefaultPii: false,
  tracesSampleRate: 0.1,
  beforeBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
    if (crumb.category === "console") return null; // console output may contain clinical data
    if (crumb.data) {
      for (const key of ["url", "from", "to"]) {
        if (key in crumb.data) crumb.data[key] = stripQuery(crumb.data[key]);
      }
    }
    return crumb;
  },
  beforeSend(event: ErrorEvent) {
    if (event.request) {
      delete event.request.data;
      delete event.request.cookies;
      delete event.request.query_string;
      if (event.request.url) event.request.url = stripQuery(event.request.url) as string;
    }
    if (event.user) event.user = { id: event.user.id };
    event.breadcrumbs = event.breadcrumbs
      ?.map((b) => sentryOptions.beforeBreadcrumb(b))
      .filter((b): b is Breadcrumb => !!b);
    return event;
  },
};
