import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";
import { config } from "dotenv";

config({ quiet: true });

const PORT = 3100;
const testDb = process.env.TEST_DATABASE_URL ?? "postgresql://postgres@localhost:5432/labournet_test";
const exe = process.env.PW_CHROMIUM ?? (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices["iPhone 15"],
    // The iPhone descriptor selects WebKit; run the same viewport and touch emulation on Chromium.
    defaultBrowserType: "chromium",
    permissions: ["geolocation"],
    launchOptions: exe ? { executablePath: exe } : {},
    trace: "off",
  },
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      DATABASE_URL: testDb,
      AUTH_SECRET: "e2e-secret",
      ALLOW_DEV_OTP: "true",
      NEXT_DIST_DIR: ".next-e2e",
      STORAGE_DRIVER: "local",
      NEXT_PUBLIC_FACE_ENGINE: "fake",
      FACE_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString("base64"),
      CRON_SECRET: "e2e-cron-secret",
    },
  },
});
