import { execSync } from "node:child_process";
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";
import { resetAndSeed } from "../../prisma/seed-lib";

config({ quiet: true });

/** Migrates labournet_test and loads the demo data once before the suite. */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://postgres@localhost:5432/labournet_test";
  if (!/_test\b/.test(url)) throw new Error(`Refusing to reset a database that is not a test database: ${url}`);
  execSync("npx prisma migrate deploy", { stdio: "pipe", env: { ...process.env, DATABASE_URL: url } });
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    await resetAndSeed(prisma);
  } finally {
    await prisma.$disconnect();
  }
}
