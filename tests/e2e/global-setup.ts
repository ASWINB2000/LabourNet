import { execSync } from "node:child_process";

/** Fresh demo data in labournet_test before the browser tests (the Prisma client is ESM, so run it via tsx). */
export default async function globalSetup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://postgres@localhost:5432/labournet_test";
  if (!/_test\b/.test(url)) throw new Error("E2E must run against a *_test database");
  const env = { ...process.env, DATABASE_URL: url };
  execSync("npx prisma migrate deploy", { stdio: "pipe", env });
  execSync("npx tsx tests/helpers/reset-db.ts", { stdio: "pipe", env });
}
