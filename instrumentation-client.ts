// Browser-side Sentry init — Next.js loads this file automatically before the app starts.
import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "@/lib/sentry-options";

Sentry.init(sentryOptions);
