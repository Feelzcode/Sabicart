import { defineConfig } from "prisma/config";

// Migrations use the direct (non-pooled) connection; the app uses the pooled one.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx src/seed.ts" },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "postgresql://localhost:5432/sabicart",
  },
});
