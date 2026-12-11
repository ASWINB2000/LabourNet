import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";
import { resetAndSeed } from "../../prisma/seed-lib";

// Run with tsx: wipes the test database and loads the demo data.
const url = process.env.DATABASE_URL ?? "";
if (!/_test\b/.test(url)) throw new Error(`Refusing to reset a database that is not a test database: ${url}`);
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
resetAndSeed(prisma)
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
