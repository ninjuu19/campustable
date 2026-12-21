import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 3100);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`,
    ...devices["Pixel 7"],
    // Use an installed Chrome when Playwright's bundled browser isn't downloaded.
    ...(process.env.PW_CHROME_PATH ? { launchOptions: { executablePath: process.env.PW_CHROME_PATH } } : {}),
    trace: "retain-on-failure",
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npx next start -p ${PORT}`,
        port: PORT,
        reuseExistingServer: true,
        // the Swiggy e2e test runs a local stand-in for mcp.swiggy.com on 3199
        // and Gemini is off so add-on suggestions and plans are the deterministic rule-based ones
        env: { SWIGGY_MODE: "demo", SWIGGY_MCP_URL: "http://127.0.0.1:3199/food", GEMINI_DISABLED: "1" },
      },
});
