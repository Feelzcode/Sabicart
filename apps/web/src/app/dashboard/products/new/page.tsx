import { COUNTRIES, type CountryCode } from "@sabicart/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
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
    <main className="mx-auto grid max-w-6xl gap-4 p-5 sm:p-8">
      <a href="/dashboard/products" className="text-sm font-semibold text-muted hover:text-ink">
        ← Products
      </a>
      <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">Add product</h1>
      <ProductForm
        currency={COUNTRIES[store.country as CountryCode]?.symbol ?? "₦"}
        categories={cats.map((c) => c.name)}
      />
    </main>
  );
}
