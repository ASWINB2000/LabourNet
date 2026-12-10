import { defineConfig } from "prisma/config";

// Prisma 7 reads the connection string from here rather than schema.prisma.
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
});
