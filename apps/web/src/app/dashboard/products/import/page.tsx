import { COUNTRIES, type CountryCode, PLANS } from "@sabicart/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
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
    <main className="mx-auto grid max-w-6xl gap-4 p-5 pb-28 sm:p-8 sm:pb-28">
      <a href="/dashboard/products" className="text-sm font-semibold text-muted hover:text-ink">
        ← Products
      </a>
      <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">Import products</h1>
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
