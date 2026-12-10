"use server";

import { revalidatePath } from "next/cache";
import { HOST_RE, storeExtras } from "@/server/billing";
import { getDb } from "@/server/db";
import { planFor } from "@/server/plan";
import { getPrimaryStore, requireUser } from "@/server/session";

/** After the one-time setup is paid: the seller tells us which domain they own. */
export async function addDomainAction(raw: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser("/dashboard/domains");
  const store = await getPrimaryStore(user.id);
  if (!store || store.ownerId !== user.id)
    return { ok: false, error: "Only the store owner can add a domain." };
  if ((await planFor(user.id)) === "STARTER")
    return { ok: false, error: "Your own domain is on Growth and Pro." };
  if (!(await storeExtras(store.id)).domainSetup)
    return { ok: false, error: "Pay the one-time setup first." };
  const host = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "");
  if (!HOST_RE.test(host))
    return { ok: false, error: "That doesn't look like a domain. Try something like yourbrand.com" };
  const db = getDb();
  if (await db.domain.findUnique({ where: { hostname: host } }))
    return { ok: false, error: "That domain is already connected to a KobaCart store." };
  await db.domain.create({ data: { storeId: store.id, hostname: host, status: "PENDING" } });
  await db.auditLog.create({
    data: { storeId: store.id, userId: user.id, action: "domain.added", target: host },
  });
  revalidatePath("/dashboard/domains");
  return { ok: true };
}
