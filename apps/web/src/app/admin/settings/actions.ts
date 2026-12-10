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
