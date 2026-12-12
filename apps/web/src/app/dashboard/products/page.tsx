import { type CountryCode, formatMoney, toMajor } from "@sabicart/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { btn } from "@/components/ui";
import { storeUrl } from "@/lib/store-url";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";
import { imageUrl } from "@/server/storage";
import { DashTop } from "../shell";
import { ProductCard } from "./product-card";

export const metadata: Metadata = { title: "Products" };

export default async function Products({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const user = await requireUser("/dashboard/products");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const { c } = await searchParams;
  const db = getDb();
  const products = await db.product.findMany({
    where: { storeId: store.id, status: { not: "ARCHIVED" } },
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
    include: { category: true, images: { orderBy: { position: "asc" }, take: 1 } },
  });
  const country = store.country as CountryCode;
  const cats = [
    ...new Map(
      products.map((p) => [p.category?.slug ?? "_none", p.category?.name ?? "No category"]),
    ).entries(),
  ];
  const shown = c ? products.filter((p) => (p.category?.slug ?? "_none") === c) : products;
  const chip = (href: string, label: string, n: number, on: boolean) => (
    <a
      key={href}
      href={href}
      aria-current={on ? "page" : undefined}
      className="flex-none rounded-[20px] border border-line bg-surface px-3.5 py-[7px] text-[13.5px] font-semibold text-ink transition hover:border-slate-400 aria-[current=page]:border-navy-line aria-[current=page]:bg-navy-select"
    >
      {label}
      <em className="ml-1 font-medium not-italic text-muted">{n}</em>
    </a>
  );
  return (
    <main className="grid grid-cols-[minmax(0,1fr)]">
      <DashTop title="Products" />
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <span className="text-muted">
          {products.length} product{products.length === 1 ? "" : "s"} ·{" "}
          {products.filter((p) => p.status === "ACTIVE").length} showing on your store
        </span>
        <span className="flex gap-2">
          <a href="/dashboard/products/import" className={btn.ghost}>
            Import
          </a>
          <a href="/dashboard/products/new" className={btn.primary}>
            + Add product
          </a>
        </span>
      </div>
      {products.length ? (
        <>
          <nav
            className="mb-3.5 flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]"
            aria-label="Filter by category"
          >
            {chip("/dashboard/products", "All", products.length, !c)}
            {cats.map(([slug, name]) =>
              chip(
                `/dashboard/products?c=${encodeURIComponent(slug)}`,
                name,
                products.filter((p) => (p.category?.slug ?? "_none") === slug).length,
                c === slug,
              ),
            )}
          </nav>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3.5">
            {shown.map((p) => (
              <ProductCard
                key={p.id}
                id={p.id}
                name={p.name}
                category={p.category?.name ?? "No category"}
                price={formatMoney(p.price, country)}
                stock={p.stock}
                visible={p.status === "ACTIVE"}
                needsDescription={!p.description && !p.summary}
                image={p.images[0] ? imageUrl(p.images[0].url, 500) : null}
                priceMajor={toMajor(p.price, country)}
                url={`${storeUrl(store.slug)}/w/${p.slug}`}
                storeName={store.name}
              />
            ))}
          </div>
        </>
      ) : (
        <section className="grid place-items-center rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-emerald/12 text-2xl">📦</div>
          <h2 className="mt-4 text-xl font-bold">Add your first product</h2>
          <p className="mt-1 max-w-sm text-muted">
            Photos, price, options like size or colour, and a short description. Takes about a minute.
          </p>
          <a href="/dashboard/products/new" className={`${btn.primary} mt-5`}>
            + Add product
          </a>
        </section>
      )}
    </main>
  );
}
