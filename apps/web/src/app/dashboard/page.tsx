import { type CountryCode, formatMoney } from "@sabicart/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { btn, Card } from "@/components/ui";
import { prettyUrl, storeUrl, subdomainUrl } from "@/lib/store-url";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";
import { getSubdomainsOn } from "@/server/settings";
import { trustStats } from "@/server/trust";
import { CopyLink } from "./copy-link";

export const metadata: Metadata = { title: "Overview" };

export default async function Overview() {
  const user = await requireUser();
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const db = getDb();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const [products, zones, pay, sales, orderCount, toShip] = await Promise.all([
    db.product.count({ where: { storeId: store.id, status: { not: "ARCHIVED" } } }),
    db.deliveryZone.findMany({ where: { storeId: store.id }, orderBy: { position: "asc" } }),
    db.paymentSettings.findUnique({ where: { storeId: store.id } }),
    db.order.aggregate({
      where: { storeId: store.id, paidAt: { gte: monthStart }, status: { notIn: ["CANCELLED", "REFUNDED"] } },
      _sum: { total: true },
      _count: true,
    }),
    db.order.count({
      where: {
        storeId: store.id,
        createdAt: { gte: monthStart },
        NOT: { paymentMethod: "PAYSTACK", paidAt: null },
      },
    }),
    db.order.count({
      where: {
        storeId: store.id,
        status: { in: ["AWAITING_PAYMENT", "PAID", "PACKED"] },
        NOT: { paymentMethod: "PAYSTACK", paidAt: null },
      },
    }),
  ]);
  const short = (await getSubdomainsOn()) ? subdomainUrl(store.slug) : null;
  const url = short ?? storeUrl(store.slug);
  const long = storeUrl(store.slug);
  const country = store.country as CountryCode;
  const payLabel =
    [
      pay?.onlineEnabled ? (pay.mode === "OWN_PAYSTACK" ? "Your Paystack" : "KobaCart Pay") : null,
      pay?.transferEnabled ? "Bank transfer" : null,
    ]
      .filter(Boolean)
      .join(" + ") || "Not set up";
  const tasks = [
    { done: true, t: "Create your store", d: "Done. Your link is live." },
    {
      done: zones.length > 0,
      t: "Set delivery areas",
      d: `${zones.length} area${zones.length === 1 ? "" : "s"} set`,
    },
    {
      done: Boolean(pay && (pay.bankVerifiedAt || pay.keysVerifiedAt || pay.mode === "MANUAL")),
      t: "Choose how you get paid",
      d: payLabel,
    },
    {
      done: products > 0,
      t: "Add your first product",
      d:
        products > 0
          ? `${products} product${products === 1 ? "" : "s"} added`
          : "Photos, price, options and a short description.",
    },
    { done: false, t: "Share your link", d: "Post it on your WhatsApp Status and Instagram bio." },
  ];
  const left = tasks.filter((t) => !t.done).length;
  const trust = await trustStats(store.id);
  return (
    <main className="mx-auto grid max-w-5xl gap-5 p-5 sm:p-8">
      <header>
        <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">
          Welcome{user.firstName ? `, ${user.firstName}` : ""} <span className="text-emerald">👋</span>
        </h1>
        <a
          href={url}
          target="_blank"
          rel="noopener"
          className="mt-2 inline-flex items-center gap-2 rounded-full bg-emerald/12 px-3 py-1 text-sm font-semibold text-emerald-deep"
        >
          <span className="size-2 rounded-full bg-emerald" /> Store live · {prettyUrl(url)}
        </a>
      </header>
      <a
        href="/dashboard/reviews"
        className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-line bg-surface p-4"
      >
        <span>
          <b>{trust.trusted ? "★ Trusted seller" : "Trusted seller"}</b>
          <small className="block text-muted">
            {trust.trusted
              ? "Buyers see the badge on your store."
              : `${trust.checks.filter((c) => c.ok).length} of ${trust.checks.length} checks met · ${trust.reviews} review${trust.reviews === 1 ? "" : "s"}`}
          </small>
        </span>
        <span className="text-sm font-semibold text-emerald-deep">See progress →</span>
      </a>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="col-span-2 rounded-card bg-navy p-5 text-white sm:col-span-1">
          <small className="text-sm text-slate-300">Sales this month</small>
          <b className="mt-2 block text-3xl">{formatMoney(sales._sum.total ?? 0, country)}</b>
          <small className="text-sm text-emerald">
            {sales._count
              ? `${sales._count} paid order${sales._count === 1 ? "" : "s"}`
              : "Your first sale is one share away"}
          </small>
        </div>
        <a
          href="/dashboard/orders"
          className="rounded-card border border-line bg-surface p-5 transition hover:border-slate-400"
        >
          <small className="text-sm text-muted">Orders this month</small>
          <b className="mt-2 block text-3xl">{orderCount}</b>
          {toShip ? (
            <small className="text-sm font-semibold text-amber-700">{toShip} need attention</small>
          ) : null}
        </a>
        <Card>
          <small className="text-sm text-muted">Products</small>
          <b className="mt-2 block text-3xl">{products}</b>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold">Get ready to sell</h2>
            <span className="text-sm font-semibold text-muted">{left ? `${left} left` : "All done"}</span>
          </div>
          <ol className="grid gap-1">
            {tasks.map((t) => (
              <li key={t.t} className="flex items-start gap-3 rounded-button p-2.5">
                <span
                  className={`mt-0.5 grid size-6 flex-none place-items-center rounded-full text-xs font-bold ${t.done ? "bg-emerald-deep text-white" : "border-2 border-line"}`}
                >
                  {t.done ? "✓" : ""}
                </span>
                <span>
                  <b className={`block text-[15px] ${t.done ? "text-muted line-through decoration-1" : ""}`}>
                    {t.t}
                  </b>
                  <small className="text-sm text-muted">{t.d}</small>
                </span>
              </li>
            ))}
          </ol>
        </Card>
        <Card className="grid content-start gap-3">
          <h2 className="text-lg font-bold">{short ? "Your store links" : "Your store link"}</h2>
          {short ? <small className="-mb-1 text-xs font-semibold text-muted">Short link</small> : null}
          <CopyLink url={url} />
          {short ? (
            <>
              <small className="-mb-1 text-xs font-semibold text-muted">Also works</small>
              <CopyLink url={long} />
            </>
          ) : null}
          <a
            className={btn.ghost}
            target="_blank"
            rel="noopener"
            href={`https://wa.me/?text=${encodeURIComponent(`Shop ${store.name} here: ${url}`)}`}
          >
            Share on WhatsApp
          </a>
          <h3 className="mt-2 text-sm font-bold">Delivery areas</h3>
          <ul className="grid gap-1 text-sm">
            {zones.map((z) => (
              <li key={z.id} className="flex justify-between">
                <span>{z.name}</span>
                <span className="font-semibold">{z.fee ? formatMoney(z.fee, country) : "Free"}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </main>
  );
}
