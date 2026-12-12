"use server";

import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";

const FEATURES = ["links", "studio", "automations", "pos", "verify", "hours", "notify", "team"];

/** Adds the seller's store to a feature's waiting list. */
export async function joinWaitlist(feature: string): Promise<{ ok: boolean }> {
  if (!FEATURES.includes(feature)) return { ok: false };
  const user = await requireUser("/dashboard");
  const store = await getPrimaryStore(user.id);
  if (!store) return { ok: false };
  const db = getDb();
  const key = `waitlist.${feature}`;
  const row = await db.siteSetting.findUnique({ where: { key } });
  const list = new Set(((row?.value ?? []) as string[]).filter((x) => typeof x === "string"));
  list.add(store.id);
  await db.siteSetting.upsert({
    where: { key },
    update: { value: [...list] },
    create: { key, value: [...list] },
  });
  return { ok: true };
}
