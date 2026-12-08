import "server-only";
import { PLANS, type PlanId } from "@sabicart/core";
import { getDb } from "@/server/db";

/** Monthly recurring revenue in kobo (yearly plans counted as a twelfth). */
export async function mrr(): Promise<number> {
  const subs = await getDb().subscription.findMany({
    where: { plan: { not: "STARTER" }, status: { in: ["ACTIVE", "TRIALING", "PAST_DUE"] } },
    select: { plan: true, interval: true },
  });
  return subs.reduce(
    (a, s) =>
      a + (s.interval === "YEARLY" ? PLANS[s.plan as PlanId].yearly / 12 : PLANS[s.plan as PlanId].monthly),
    0,
  );
}

export const planOf = async (userId: string): Promise<PlanId> =>
  ((await getDb().subscription.findUnique({ where: { userId }, select: { plan: true } }))?.plan as
    | PlanId
    | undefined) ?? "STARTER";

/** Sales through stores (paid orders) since a date, in kobo. */
export async function gmvSince(since: Date): Promise<number> {
  const r = await getDb().order.aggregate({ where: { paidAt: { gte: since } }, _sum: { total: true } });
  return r._sum.total ?? 0;
}
