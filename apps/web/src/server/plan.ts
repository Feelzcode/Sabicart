import "server-only";
import type { PlanId } from "@sabicart/core";
import { isAdminEmail } from "@/server/admin-emails";
import { getDb } from "@/server/db";

/**
 * The plan whose features a user gets. KobaCart admins get every Pro feature on their own
 * stores, so demo and test stores can try everything (own Paystack, paid templates, no limits).
 */
export async function planFor(userId: string): Promise<PlanId> {
  const u = await getDb().user.findUnique({
    where: { id: userId },
    select: { email: true, subscription: { select: { plan: true, status: true } } },
  });
  if (!u) return "STARTER";
  if (isAdminEmail(u.email)) return "PRO";
  const s = u.subscription;
  return s && s.status !== "CANCELLED" ? (s.plan as PlanId) : "STARTER";
}

/** True when the user is a KobaCart admin (test and demo rules apply to their own stores). */
export async function isAdminUser(userId: string) {
  const u = await getDb().user.findUnique({ where: { id: userId }, select: { email: true } });
  return Boolean(u && isAdminEmail(u.email));
}
