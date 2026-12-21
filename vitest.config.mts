import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      // `server-only` throws outside React Server Components; tests run in plain Node.
      "server-only": fileURLToPath(new URL("./tests/unit/support/empty.ts", import.meta.url)),
    },
  },
  // 20 s: tests that reset modules re-import firebase-admin and the MCP SDK cold, which
  // takes longer than the 5 s default on slower Windows machines.
  test: { include: ["tests/unit/**/*.test.ts"], environment: "node", testTimeout: 20_000 },
});
