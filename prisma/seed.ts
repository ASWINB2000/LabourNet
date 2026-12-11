import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { resetAndSeed, seedDemo, seedTrades } from "./seed-lib";

// `prisma db seed` loads the trades and, on an empty database, the demo data.
// SEED_RESET=1 wipes everything first.
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  if (process.env.SEED_RESET === "1") {
    await resetAndSeed(prisma);
    console.log("Database reset and seeded with demo data.");
    return;
  }
  await seedTrades(prisma);
  if ((await prisma.user.count()) > 0) {
    console.log("Users already exist: trades refreshed, demo data skipped (SEED_RESET=1 npm run db:seed to wipe and reseed).");
    return;
  }
  await seedDemo(prisma);
  console.log("Seeded demo data. Builder +91 90000 00001, contractors +91 90000 00002..06, dev OTP 123456.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
