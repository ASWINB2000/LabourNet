import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma 7 reads the connection string from here rather than schema.prisma.
// `prisma generate` does not need a database; migrate/seed do.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
});
