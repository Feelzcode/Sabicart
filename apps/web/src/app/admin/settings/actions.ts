"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/server/admin";
import { getDb } from "@/server/db";
import { type HomeTheme, setHomeTheme, setSubdomainsOn } from "@/server/settings";

export async function saveHomeTheme(theme: string): Promise<{ ok: boolean }> {
  const user = await requireAdmin();
  if (theme !== "light" && theme !== "dark" && theme !== "system") return { ok: false };
  await setHomeTheme(theme as HomeTheme, user.id);
  revalidatePath("/");
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function saveSubdomains(on: boolean): Promise<{ ok: boolean }> {
  const user = await requireAdmin();
  await setSubdomainsOn(on, user.id);
  await getDb().auditLog.create({ data: { userId: user.id, action: "admin.subdomains", meta: { on } } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function savePriceFloors(
  input: Record<string, number>,
): Promise<{ ok: boolean; error?: string }> {
  const user = await requireAdmin();
  const { COUNTRIES, DEFAULT_PRICE_FLOOR } = await import("@sabicart/core");
  const { setPriceFloors } = await import("@/server/settings");
  const out: Record<string, number> = {};
  for (const cur of Object.keys(DEFAULT_PRICE_FLOOR)) {
    const major = input[cur];
    if (typeof major !== "number" || !Number.isFinite(major) || major < 0 || major > 100_000)
      return { ok: false, error: `Check the ${cur} amount.` };
    const c = Object.values(COUNTRIES).find((x) => x.currency === cur);
    out[cur] = Math.round(major * (c?.minorUnits ?? 100));
  }
  await setPriceFloors(out, user.id);
  await getDb().auditLog.create({ data: { userId: user.id, action: "admin.price_floor", meta: out } });
  revalidatePath("/admin/settings");
  return { ok: true };
}
