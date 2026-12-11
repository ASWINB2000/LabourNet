import { defineConfig } from "vitest/config";
import path from "node:path";
import { config } from "dotenv";

config({ quiet: true });
const url = process.env.TEST_DATABASE_URL ?? "postgresql://postgres@localhost:5432/labournet_test";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname),
      "server-only": path.resolve(import.meta.dirname, "tests/helpers/server-only-stub.ts"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    globalSetup: ["tests/helpers/global-setup.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    env: {
      DATABASE_URL: url,
      AUTH_SECRET: "test-secret",
      ALLOW_DEV_OTP: "true",
      FACE_ENCRYPTION_KEY: Buffer.alloc(32, 42).toString("base64"),
      CRON_SECRET: "test-cron-secret",
      NODE_ENV: "test",
    },
  },
});
