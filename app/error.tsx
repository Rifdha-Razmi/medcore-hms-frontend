"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { report } from "@/lib/monitoring";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => report(error), [error]);
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground max-w-sm text-sm">
        An unexpected error occurred. The issue has been logged.
      </p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
