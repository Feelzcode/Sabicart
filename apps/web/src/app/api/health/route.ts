import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** GET /api/health. Add ?db=1 to also check the database connection. */
export async function GET(req: Request) {
  const checkDb = new URL(req.url).searchParams.get("db") === "1";
  let db: "skipped" | "ok" | "error" = "skipped";
  if (checkDb) {
    try {
      const { getDb } = await import("@sabicart/db");
      await getDb().$queryRaw`SELECT 1`;
      db = "ok";
    } catch {
      db = "error";
    }
  }
  return NextResponse.json(
    { ok: db !== "error", service: "web", db },
    { status: db === "error" ? 503 : 200 },
  );
}
