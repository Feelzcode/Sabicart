import { COUNTRIES, type CountryCode, formatMoney, readExtras, readQuestions, toMajor } from "@sabicart/core";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DashTop } from "@/app/dashboard/shell";
import { storeUrl } from "@/lib/store-url";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";
import { ShareLink } from "../../share-link";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/products/${id}`);
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const db = getDb();
  const p = await db.product.findFirst({
    where: { id, storeId: store.id, status: { not: "ARCHIVED" } },
    include: {
      category: true,
      images: { orderBy: { position: "asc" } },
      optionGroups: { orderBy: { position: "asc" }, include: { values: { orderBy: { position: "asc" } } } },
    },
  });
  if (!p) notFound();
  const cats = await db.category.findMany({
    where: { storeId: store.id },
    orderBy: { position: "asc" },
    select: { name: true },
  });
  const c = store.country as CountryCode;
  return (
    <main className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <DashTop title={p.name} />
      <div className="-mt-2 flex flex-wrap items-center justify-between gap-3">
        <a
          href="/dashboard/products"
          className="text-sm font-bold text-muted underline underline-offset-2 hover:text-ink"
        >
          ← Products
        </a>
        {p.status === "ACTIVE" ? (
          <ShareLink
            url={`${storeUrl(store.slug)}/w/${p.slug}`}
            title={p.name}
            text={`${p.name} · ${formatMoney(p.price, c)} · ${store.name}`}
          />
        ) : null}
      </div>
      <ProductForm
        currency={COUNTRIES[c]?.symbol ?? "₦"}
        categories={cats.map((x) => x.name)}
        initial={{
          id: p.id,
          name: p.name,
          price: toMajor(p.price, c),
          compareAt: p.compareAtPrice ? toMajor(p.compareAtPrice, c) : null,
          stock: p.stock,
          visible: p.status === "ACTIVE",
          category: p.category?.name ?? null,
          summary: p.summary ?? "",
          facts: p.facts,
          description: p.description ?? "",
          options: p.optionGroups.map((g) => ({
            name: g.name,
            values: g.values.map((v) => v.value),
            adds: g.values.map((v) => toMajor(v.priceDelta, c)),
          })),
          extras: readExtras(p.extras).map((x) => ({ name: x.name, price: toMajor(x.price, c) })),
          questions: readQuestions(p.questions),
          images: p.images.map((i) => ({ url: i.url, key: i.key, width: i.width, height: i.height })),
        }}
      />
    </main>
  );
}
