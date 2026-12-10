import type { NextConfig } from "next";

// The fake face engine (a "Simulate face" button instead of a camera) exists for E2E tests and screenshots.
// A production build must never ship it: refuse unless the screenshots script opts in explicitly.
if (process.env.NEXT_PUBLIC_FACE_ENGINE === "fake" && process.env.NODE_ENV === "production" && process.env.ALLOW_FAKE_FACE_BUILD !== "1") {
  throw new Error("NEXT_PUBLIC_FACE_ENGINE=fake is not allowed in a production build.");
}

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
