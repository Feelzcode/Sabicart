import { PLANS, productLimit } from "@sabicart/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TEMPLATES } from "@/lib/templates";
import { getCatalog, getFeatures, ownedTemplates, storeExtras, waBalance } from "@/server/billing";
import { getDb } from "@/server/db";
import { planFor } from "@/server/plan";
import { getMyStores, getPrimaryStore, requireUser } from "@/server/session";
import { BillingView } from "./billing-view";

export const metadata: Metadata = { title: "Plan & billing" };
export const dynamic = "force-dynamic";

export default async function Billing({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const user = await requireUser("/dashboard/billing");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  if (store.ownerId !== user.id) redirect("/dashboard");
  const db = getDb();
  const [plan, sub, cat, feat, extras, owned, wa, stores, me, nProducts, nZones, hist] = await Promise.all([
    planFor(user.id),
    db.subscription.findUnique({ where: { userId: user.id } }),
    getCatalog(),
    getFeatures(),
    storeExtras(store.id),
    ownedTemplates(user.id),
    waBalance(user.id),
    getMyStores(user.id),
    db.user.findUnique({ where: { id: user.id }, select: { planVersion: true } }),
    db.product.count({ where: { storeId: store.id, status: { not: "ARCHIVED" } } }),
    db.deliveryZone.count({ where: { storeId: store.id, active: true, isPickup: false } }),
    db.purchase.findMany({
      where: { userId: user.id, status: { in: ["PAID", "DUPLICATE", "REFUNDED"] } },
      orderBy: { paidAt: "desc" },
      take: 30,
      select: {
        checkout: true,
        paidAt: true,
        amount: true,
        creditUsed: true,
        status: true,
        meta: true,
        kind: true,
        item: true,
      },
    }),
  ]);
  const { paid } = await searchParams;
  // One row per payment, with everything bought together.
  const pays = new Map<string, { date: string; what: string[]; amount: number; status: string }>();
  for (const h of hist) {
    const p = pays.get(h.checkout) ?? {
      date: (h.paidAt ?? new Date()).toISOString(),
      what: [],
      amount: 0,
      status: "Paid",
    };
    p.what.push(String((h.meta as { label?: string } | null)?.label ?? h.item));
    p.amount += h.amount - h.creditUsed;
    if (h.status !== "PAID") p.status = h.status === "DUPLICATE" ? "Refund due" : "Refunded";
    pays.set(h.checkout, p);
  }
  const legacy = me?.planVersion === 1;
  return (
    <BillingView
      justPaid={paid === "1" ? "paid" : paid === "0" ? "pending" : null}
      plan={plan}
      store={{ name: store.name }}
      sub={
        sub
          ? {
              interval: sub.interval,
              status: sub.status,
              paidAmount: sub.paidAmount,
              renews: sub.currentPeriodEnd?.toISOString() ?? null,
              grace: sub.graceUntil?.toISOString() ?? null,
              scheduled: sub.scheduledPlan,
              credit: sub.credit,
              card:
                sub.cardAuthEnc && sub.cardLast4
                  ? { brand: sub.cardBrand ?? "Card", last4: sub.cardLast4, exp: sub.cardExp ?? "" }
                  : null,
              autoRenew: sub.autoRenew,
              granted: Boolean(sub.grantedById),
            }
          : null
      }
      cat={cat}
      feat={feat}
      usage={{
        products: nProducts,
        productCap: productLimit(plan, { slots: extras.slots, legacy }),
        zones: nZones,
        zoneCap: PLANS[plan].maxDeliveryZones ?? 0,
        stores: stores.length,
        storeCap: PLANS[plan].maxStores,
        wa,
        waMonthly: PLANS[plan].waMonthly,
      }}
      extras={{
        slots: extras.slotsAt?.toISOString() ?? (extras.slots ? new Date().toISOString() : null),
        badgeUntil: extras.badgeUntil?.toISOString() ?? null,
        domainSetup: extras.domainSetup,
      }}
      legacy={legacy}
      owned={owned.map((id) => TEMPLATES.find((t) => t.id === id)?.name ?? id)}
      history={[...pays.values()]}
    />
  );
}
