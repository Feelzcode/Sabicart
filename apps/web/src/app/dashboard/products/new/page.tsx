import { COUNTRIES, type CountryCode } from "@sabicart/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashTop } from "@/app/dashboard/shell";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProduct() {
  const user = await requireUser("/dashboard/products/new");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const cats = await getDb().category.findMany({
    where: { storeId: store.id },
    orderBy: { position: "asc" },
    select: { name: true },
  });
  return (
    <main className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <DashTop title="Add product" />
      <a
        href="/dashboard/products"
        className="-mt-2 text-sm font-bold text-muted underline underline-offset-2 hover:text-ink"
      >
        ← Products
      </a>
      <ProductForm
        currency={COUNTRIES[store.country as CountryCode]?.symbol ?? "₦"}
        categories={cats.map((c) => c.name)}
      />
    </main>
  );
}
