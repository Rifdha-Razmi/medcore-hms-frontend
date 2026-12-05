// Server / edge Sentry init — Next.js calls register() once per runtime.
import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "@/lib/sentry-options";

export function register() {
  Sentry.init(sentryOptions);
}

/** Reports errors thrown in server components, route handlers and middleware. */
export const onRequestError = Sentry.captureRequestError;
