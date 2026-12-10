import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { storeUrl, subdomainUrl } from "@/lib/store-url";
import { getCatalog, getFeatures, storeExtras } from "@/server/billing";
import { getDb } from "@/server/db";
import { planFor } from "@/server/plan";
import { getPrimaryStore, requireUser } from "@/server/session";
import { getSubdomainsOn } from "@/server/settings";
import { DomainsView } from "./domains-view";

export const metadata: Metadata = { title: "Domains" };
export const dynamic = "force-dynamic";

export default async function Domains({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const user = await requireUser("/dashboard/domains");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const [plan, cat, feat, extras, domains, pendingNew] = await Promise.all([
    planFor(store.ownerId),
    getCatalog(),
    getFeatures(),
    storeExtras(store.id),
    getDb().domain.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "asc" } }),
    getDb().purchase.findMany({
      where: { storeId: store.id, kind: "DOMAIN_NEW", status: "PAID", done: false },
      select: { item: true },
      distinct: ["item"],
    }),
  ]);
  return (
    <DomainsView
      owner={store.ownerId === user.id}
      plan={plan}
      storeName={store.name}
      slug={store.slug}
      link={storeUrl(store.slug)}
      short={(await getSubdomainsOn()) ? subdomainUrl(store.slug) : null}
      cat={cat}
      feat={feat}
      setupPaid={extras.domainSetup}
      domains={domains.map((d) => ({ host: d.hostname, status: d.status }))}
      registering={pendingNew.map((p) => p.item)}
      openNew={(await searchParams).new === "1"}
    />
  );
}
