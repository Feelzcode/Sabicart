import { COUNTRIES, type CountryCode, PLANS } from "@sabicart/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashTop } from "@/app/dashboard/shell";
import { importRoom, productsForMatching, storeImports } from "@/server/imports";
import { getPrimaryStore, requireUser } from "@/server/session";
import { storageReady } from "@/server/storage";
import { ImportCentre } from "./import-centre";

export const metadata: Metadata = { title: "Import products" };

export default async function ImportPage() {
  const user = await requireUser("/dashboard/products/import");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const country = store.country as CountryCode;
  const [existing, room, history] = await Promise.all([
    productsForMatching(store.id),
    importRoom(store.id, store.ownerId),
    storeImports(store.id),
  ]);
  return (
    <main className="grid grid-cols-[minmax(0,1fr)] gap-4 pb-12">
      <DashTop title="Import products" />
      <a
        href="/dashboard/products"
        className="-mt-2 text-sm font-bold text-muted underline underline-offset-2 hover:text-ink"
      >
        ← Products
      </a>
      <ImportCentre
        country={country}
        currency={COUNTRIES[country]?.symbol ?? "₦"}
        photosReady={storageReady()}
        existing={existing.map((p) => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          price: p.price,
          stock: p.stock,
        }))}
        room={{ ...room, planName: PLANS[room.plan].name }}
        history={history.map((h) => ({
          ...h,
          notImported: (h.notImported as { n: string; why: string; f?: boolean }[]) ?? [],
          createdAt: h.createdAt.toISOString(),
          undoneAt: h.undoneAt?.toISOString() ?? null,
        }))}
      />
    </main>
  );
}
