import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import ws from "ws";
import { PrismaClient } from "./generated/client";

export * from "./generated/client";

/**
 * One Prisma client per process.
 * DB_DRIVER=neon → Neon serverless driver (Vercel). DB_DRIVER=pg → plain Postgres (VPS / NestJS).
 */
function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const driver = process.env.DB_DRIVER ?? "neon";
  if (driver === "pg") return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  if (typeof WebSocket === "undefined") neonConfig.webSocketConstructor = ws;
  return new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });
}

const globalForDb = globalThis as unknown as { __sabicartDb?: PrismaClient };

/** Lazily created so importing this package never needs a database at build time. */
export function getDb(): PrismaClient {
  if (!globalForDb.__sabicartDb) globalForDb.__sabicartDb = createClient();
  return globalForDb.__sabicartDb;
}
