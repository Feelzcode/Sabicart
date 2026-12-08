import { type CountryCode, formatMoney } from "@sabicart/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { btn, Card } from "@/components/ui";
import { prettyUrl, storeUrl } from "@/lib/store-url";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";
import { CopyLink } from "./copy-link";

export const metadata: Metadata = { title: "Overview" };

export default async function Overview() {
  const user = await requireUser();
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const db = getDb();
  const [products, zones, pay] = await Promise.all([
    db.product.count({ where: { storeId: store.id, status: { not: "ARCHIVED" } } }),
    db.deliveryZone.findMany({ where: { storeId: store.id }, orderBy: { position: "asc" } }),
    db.paymentSettings.findUnique({ where: { storeId: store.id } }),
  ]);
  const url = storeUrl(store.slug);
  const country = store.country as CountryCode;
  const payLabel =
    pay?.mode === "SABI_PAY"
      ? "SabiCart Pay"
      : pay?.mode === "OWN_PAYSTACK"
        ? "Your Paystack"
        : "Bank transfer / WhatsApp";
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
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="col-span-2 rounded-card bg-navy p-5 text-white sm:col-span-1">
          <small className="text-sm text-slate-300">Sales this month</small>
          <b className="mt-2 block text-3xl">{formatMoney(0, country)}</b>
          <small className="text-sm text-emerald">Your first sale is one share away</small>
        </div>
        <Card>
          <small className="text-sm text-muted">Orders</small>
          <b className="mt-2 block text-3xl">0</b>
        </Card>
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
          <h2 className="text-lg font-bold">Your store link</h2>
          <CopyLink url={url} />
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
