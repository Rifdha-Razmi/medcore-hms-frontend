import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./", import.meta.url)) } },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}"],
    css: false,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      // Core client logic. The mock API is covered by contract tests but excluded from the
      // percentage because it is a development stand-in for the NestJS backend.
      include: ["lib/**", "store/**", "components/shared/**", "components/modules/auth/**"],
      exclude: [
        "lib/uploads.ts",
        "lib/monitoring.ts",
        "lib/query-client.ts",
        "lib/download.ts",
        "components/shared/charts.tsx",
        "components/shared/heat-map.tsx",
        "components/modules/auth/otp-verify.tsx",
        "components/modules/auth/register-form.tsx",
        "components/modules/auth/password-reset.tsx",
      ],
      // PRD §11: unit-tested helpers, schemas and stores must stay at 80%+.
      thresholds: { lines: 80, statements: 80, functions: 80 },
    },
  },
});
