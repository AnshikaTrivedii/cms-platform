import { defineConfig } from "@playwright/test";
export default defineConfig({
  timeout: 60_000,
  expect: { timeout: 10_000 },
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://localhost:3005",
    browserName: "chromium",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node tests/e2e/mock-api.mjs",
      url: "http://localhost:4011/ready",
      reuseExistingServer: false,
    },
    {
      command: "npm run dev",
      url: "http://localhost:3005/login",
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        ORION_API_URL: "http://localhost:4011",
        STAFF_APP_ORIGIN: "http://localhost:3005",
        SESSION_PASSWORD: "isolated-playwright-session-password-32-characters",
        CUSTOMER_APP_URL: "http://localhost:4000",
      },
    },
  ],
});
