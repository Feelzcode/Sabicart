import { Controller, Get, Query } from "@nestjs/common";

/** Same contract as the web app's GET /api/health, so the switch is invisible to the frontend. */
@Controller("health")
export class HealthController {
  @Get()
  async health(@Query("db") db?: string) {
    let status: "skipped" | "ok" | "error" = "skipped";
    if (db === "1") {
      try {
        const { getDb } = await import("@sabicart/db");
        await getDb().$queryRaw`SELECT 1`;
        status = "ok";
      } catch {
        status = "error";
      }
    }
    return { ok: status !== "error", service: "api", db: status };
  }
}
