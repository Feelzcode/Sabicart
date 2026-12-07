import type { NextConfig } from "next";

const config: NextConfig = {
  // Workspace packages ship TypeScript source.
  transpilePackages: ["@sabicart/core", "@sabicart/ui", "@sabicart/db"],
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-neon", "@prisma/adapter-pg", "ws", "pg"],
  images: { remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }] },
  poweredByHeader: false,
};

export default config;
