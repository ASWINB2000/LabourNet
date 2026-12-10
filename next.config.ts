import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets the E2E suite run its own server beside `next dev` (different output folder).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // The Prisma client uses the `pg` driver at runtime; keep it out of the bundle.
  serverExternalPackages: ["pg", "@prisma/adapter-pg"],
  experimental: {
    // Job attachments (drawings, BOQ) and check-in photos travel in server-action form data:
    // up to 4 files of 10 MB each, validated again on the server.
    serverActions: { bodySizeLimit: "45mb" },
    proxyClientMaxBodySize: "45mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
