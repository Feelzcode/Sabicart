import { COUNTRIES, type CountryCode, PLANS, toMajor } from "@sabicart/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getFeatures } from "@/server/billing";
import { getDb } from "@/server/db";
import { planFor } from "@/server/plan";
import { getPrimaryStore, requireUser } from "@/server/session";
import { DeliveryView } from "./delivery-view";

export const metadata: Metadata = { title: "Delivery" };

export default async function Delivery() {
  const user = await requireUser("/dashboard/delivery");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const db = getDb();
  const cc = store.country as CountryCode;
  const [zones, plan, feats, wl, full] = await Promise.all([
    db.deliveryZone.findMany({ where: { storeId: store.id }, orderBy: [{ position: "asc" }, { id: "asc" }] }),
    planFor(store.ownerId),
    getFeatures(),
    db.siteSetting.findUnique({ where: { key: "waitlist.autodelivery" } }),
    db.store.findUniqueOrThrow({ where: { id: store.id }, select: { freeDeliveryMin: true, address: true } }),
  ]);
  const maj = (n: number | null) => (n == null ? null : toMajor(n, cc));
  return (
    <main className="mx-auto grid max-w-6xl gap-4 p-5 sm:p-8">
      <header>
        <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">Delivery</h1>
        <p className="text-muted">How buyers get their orders, and what they pay for it.</p>
      </header>
      <DeliveryView
        sym={COUNTRIES[cc].symbol}
        country={cc}
        plan={PLANS[plan].name}
        limit={PLANS[plan].maxDeliveryZones}
        upgrade={plan !== "PRO"}
        freeMin={maj(full.freeDeliveryMin)}
        storeAddress={full.address ?? ""}
        auto={feats.ship}
        waitlisted={((wl?.value ?? []) as string[]).includes(store.id)}
        options={zones.map((z) => ({
          id: z.id,
          name: z.name,
          method: z.isPickup ? "PICKUP" : z.method,
          fee: maj(z.fee) ?? 0,
          lo: maj(z.feeLow),
          hi: maj(z.feeHigh),
          areas: z.areas ?? [],
          eta: z.eta ?? "",
          by: z.deliveredBy ?? "",
          address: z.pickupAddress ?? (z.isPickup ? (full.address ?? "") : ""),
          active: z.active,
        }))}
      />
    </main>
  );
}
