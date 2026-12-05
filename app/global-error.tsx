"use client";

import { useEffect } from "react";
import { report } from "@/lib/monitoring";

/** Last-resort boundary for errors in the root layout itself — reported to Sentry. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => report(error, { boundary: "global" }), [error]);
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          display: "grid",
          placeItems: "center",
          minHeight: "100dvh",
          margin: 0,
        }}
      >
        <div style={{ textAlign: "center" }}>
          <h1 style={{ fontSize: 18 }}>MedCore HMS hit an unexpected error</h1>
          <p style={{ color: "#64748b", fontSize: 14 }}>
            The issue has been reported. Please reload the page.
          </p>
          <button onClick={() => location.reload()} style={{ marginTop: 12, padding: "8px 16px" }}>
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
