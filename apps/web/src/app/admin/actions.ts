"use server";

import { revalidatePath } from "next/cache";
import { TEMPLATES } from "@/lib/templates";
import { requireAdmin } from "@/server/admin";
import { getDb } from "@/server/db";
import { getTemplateRules, setTemplateRules } from "@/server/settings";

type StoreAction = "hold" | "release" | "suspend" | "restore";

export async function storeAction(
  storeId: string,
  action: StoreAction,
  note: string,
): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const n = note.trim();
  if ((action === "hold" || action === "suspend") && n.length < 3)
    return { ok: false, error: "Add a short note for the history" };
  const db = getDb();
  const data =
    action === "hold"
      ? { payoutsHeld: true }
      : action === "release"
        ? { payoutsHeld: false }
        : action === "suspend"
          ? { status: "DEACTIVATED" as const, payoutsHeld: true }
          : { status: "ACTIVE" as const };
  await db.$transaction([
    db.store.update({ where: { id: storeId }, data }),
    db.auditLog.create({
      data: { storeId, userId: admin.id, action: `admin.${action}`, meta: { note: n || null } },
    }),
  ]);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function setTemplate(
  id: string,
  patch: { on?: boolean; tier?: "free" | "paid" },
): Promise<void> {
  const admin = await requireAdmin();
  const t = TEMPLATES.find((x) => x.id === id);
  if (!t) return;
  const rules = await getTemplateRules();
  const cur = rules[id] ?? { on: true, tier: t.tier };
  rules[id] = { ...cur, ...patch };
  await setTemplateRules(rules, admin.id);
  await getDb().auditLog.create({
    data: { userId: admin.id, action: "admin.template", target: id, meta: rules[id] },
  });
  revalidatePath("/admin/templates");
}
