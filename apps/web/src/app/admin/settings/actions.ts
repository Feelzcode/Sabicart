"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/server/admin";
import { type HomeTheme, setHomeTheme } from "@/server/settings";

export async function saveHomeTheme(theme: string): Promise<{ ok: boolean }> {
  const user = await requireAdmin();
  if (theme !== "light" && theme !== "dark" && theme !== "system") return { ok: false };
  await setHomeTheme(theme as HomeTheme, user.id);
  revalidatePath("/");
  revalidatePath("/admin/settings");
  return { ok: true };
}
