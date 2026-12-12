import { type CountryCode, formatMoney } from "@sabicart/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashTop } from "@/app/dashboard/shell";
import { storeUrl, subdomainUrl } from "@/lib/store-url";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";
import { getSubdomainsOn } from "@/server/settings";
import { trustStats } from "@/server/trust";
import { CopyLink } from "./copy-link";
import { SalesChart } from "./sales-chart";

export const metadata: Metadata = { title: "Overview" };

const pn = "rounded-[18px] border border-line bg-surface p-[18px]";
const SOURCE: Record<string, string> = {
  STORE: "Store page",
  QUICK_VIEW: "/w/ link",
  BIO: "Link in bio",
  POS: "POS",
};
const BADGE: Record<string, [string, string]> = {
  AWAITING_PAYMENT: ["Awaiting payment", "bg-[#FEF3C7] text-[#92400E]"],
  PAID: ["Paid", "bg-[rgba(59,130,246,.14)] text-[#3B82F6]"],
  PACKED: ["Packed", "bg-[rgba(245,158,11,.16)] text-[#D97706]"],
  SHIPPED: ["Shipped", "bg-[rgba(139,92,246,.15)] text-[#8B5CF6]"],
  DELIVERED: ["Delivered", "bg-emerald/15 text-emerald"],
  CANCELLED: ["Cancelled", "bg-[#F1F5F9] text-[#64748B]"],
  REFUNDED: ["Refunded", "bg-[#F1F5F9] text-[#64748B]"],
};

function ago(d: Date) {
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const days = Math.round(h / 24);
  return days === 1 ? "Yesterday" : `${days} days ago`;
}

/** Midnight today in the store's time zone, as a Date. */
function startOfDay(tz: string, back = 0) {
  const now = new Date();
  const local = new Date(now.toLocaleString("en-US", { timeZone: tz }));
  const offset = now.getTime() - local.getTime();
  local.setHours(0, 0, 0, 0);
  local.setDate(local.getDate() - back);
  return new Date(local.getTime() + offset);
}

export default async function Overview() {
  const user = await requireUser();
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const db = getDb();
  const tz = "Africa/Lagos";
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: tz }));
  const monthStart = startOfDay(tz, now.getDate() - 1);
  const lastMonthStart = new Date(monthStart);
  lastMonthStart.setMonth(lastMonthStart.getMonth() - 1);
  const weekStart = startOfDay(tz, 6);
  const monthAgo = startOfDay(tz, 30);
  const seen = { NOT: { paymentMethod: "PAYSTACK" as const, paidAt: null } };
  const sold = { status: { notIn: ["CANCELLED" as const, "REFUNDED" as const] } };
  const [
    products,
    visible,
    zones,
    pay,
    sales,
    lastSales,
    orderCount,
    linkOrders,
    toShip,
    week,
    areas,
    recent,
    rating,
  ] = await Promise.all([
    db.product.count({ where: { storeId: store.id, status: { not: "ARCHIVED" } } }),
    db.product.count({ where: { storeId: store.id, status: "ACTIVE" } }),
    db.deliveryZone.findMany({ where: { storeId: store.id }, orderBy: { position: "asc" } }),
    db.paymentSettings.findUnique({ where: { storeId: store.id } }),
    db.order.aggregate({
      where: { storeId: store.id, paidAt: { gte: monthStart }, ...sold },
      _sum: { total: true },
      _count: true,
    }),
    db.order.aggregate({
      where: { storeId: store.id, paidAt: { gte: lastMonthStart, lt: monthStart }, ...sold },
      _sum: { total: true },
    }),
    db.order.count({ where: { storeId: store.id, createdAt: { gte: monthStart }, ...seen } }),
    db.order.count({
      where: { storeId: store.id, createdAt: { gte: monthStart }, source: "QUICK_VIEW", ...seen },
    }),
    db.order.count({
      where: { storeId: store.id, status: { in: ["AWAITING_PAYMENT", "PAID", "PACKED"] }, ...seen },
    }),
    db.order.findMany({
      where: { storeId: store.id, paidAt: { gte: weekStart }, ...sold },
      select: { paidAt: true, total: true },
    }),
    db.order.groupBy({
      by: ["deliveryZoneName"],
      where: { storeId: store.id, createdAt: { gte: monthAgo }, ...seen, ...sold },
      _count: true,
    }),
    db.order.findMany({
      where: { storeId: store.id, ...seen },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { customer: { select: { name: true } } },
    }),
    db.review.aggregate({
      where: { storeId: store.id, status: "VISIBLE" },
      _avg: { rating: true },
      _count: true,
    }),
  ]);
  const short = (await getSubdomainsOn()) ? subdomainUrl(store.slug) : null;
  const url = short ?? storeUrl(store.slug);
  const country = store.country as CountryCode;
  const money = (v: number) => formatMoney(v, country);
  const trust = await trustStats(store.id);
  const me = await db.user.findUnique({ where: { id: user.id }, select: { phoneVerifiedAt: true } });

  // Overdue: paid more than a day ago and not shipped.
  const late = await db.order.findFirst({
    where: {
      storeId: store.id,
      status: { in: ["PAID", "PACKED"] },
      OR: [{ deliveryStatus: null }, { deliveryStatus: "PAID" }],
      paidAt: { lt: new Date(Date.now() - 864e5) },
    },
    orderBy: { paidAt: "asc" },
    include: { customer: { select: { name: true } } },
  });

  const total = sales._sum.total ?? 0;
  const prev = lastSales._sum.total ?? 0;
  const change = prev ? Math.round(((total - prev) / prev) * 100) : null;

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const days: [string, number, string][] = Array.from({ length: 7 }, (_, i) => {
    const from = startOfDay(tz, 6 - i);
    const to = startOfDay(tz, 5 - i);
    const v = week
      .filter((o) => o.paidAt && o.paidAt >= from && (i === 6 || o.paidAt < to))
      .reduce((a, o) => a + o.total, 0);
    const label = dayNames[new Date(from.toLocaleString("en-US", { timeZone: tz })).getDay()] ?? "";
    return [i === 6 ? "Today" : label, v, money(v)];
  });
  const areaTotal = areas.reduce((a, z) => a + z._count, 0);
  const topAreas = areas
    .map((z) => [z.deliveryZoneName || "Pickup", Math.round((z._count / (areaTotal || 1)) * 100)] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  const payLabel =
    [
      pay?.onlineEnabled ? (pay.mode === "OWN_PAYSTACK" ? "Your Paystack" : "KobaCart Pay") : null,
      pay?.transferEnabled ? "Bank transfer" : null,
    ]
      .filter(Boolean)
      .join(" + ") || "Not set up";
  const tasks = [
    {
      done: zones.length > 0,
      t: "Set delivery areas",
      d: `${zones.length} area${zones.length === 1 ? "" : "s"} set`,
      href: "/dashboard/delivery",
    },
    {
      done: Boolean(pay && (pay.bankVerifiedAt || pay.keysVerifiedAt || pay.mode === "MANUAL")),
      t: "Choose how you get paid",
      d: payLabel,
      href: "/dashboard/payments",
    },
    {
      done: products > 0,
      t: "Add your first product",
      d:
        products > 0
          ? `${products} product${products === 1 ? "" : "s"} added`
          : "Photos, price, options and a short description.",
      href: "/dashboard/products/new",
    },
  ];
  const left = tasks.filter((t) => !t.done);
  const met = trust.checks.filter((c) => c.ok).length;

  return (
    <main className="grid grid-cols-[minmax(0,1fr)]">
      <DashTop
        title={
          <>
            Welcome back, <em>{store.name}</em>
          </>
        }
      />
      {late ? (
        <div className="mb-3.5 flex flex-wrap items-center gap-3 rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] px-4 py-3 text-[#78350F]">
          <span aria-hidden className="text-lg">
            ⏰
          </span>
          <div className="min-w-0 flex-1">
            <b className="block">Action needed: #{late.reference} is overdue</b>
            <small className="text-[13px]">
              Paid more than a day ago. Ship soon so {late.customer.name.split(" ")[0]} isn&apos;t left
              waiting.
            </small>
          </div>
          <a
            href="/dashboard/orders"
            className="inline-flex h-10 items-center rounded-xl bg-emerald px-4 text-sm font-bold text-white"
          >
            View order
          </a>
        </div>
      ) : null}
      {left.length ? (
        <div className={`${pn} mb-3.5`}>
          <h2 className="mb-2 flex items-center justify-between text-[17px] font-bold">
            Get ready to sell{" "}
            <small className="text-[12.5px] font-semibold text-muted">{left.length} left</small>
          </h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {tasks.map((t) => (
              <a
                key={t.t}
                href={t.href}
                className="flex items-start gap-2.5 rounded-xl bg-sub p-3 transition hover:bg-line"
              >
                <span
                  className={`mt-0.5 grid size-6 flex-none place-items-center rounded-full text-xs font-bold ${t.done ? "bg-emerald-deep text-white" : "border-2 border-line bg-surface"}`}
                >
                  {t.done ? "✓" : ""}
                </span>
                <span>
                  <b
                    className={`block text-[14.5px] ${t.done ? "text-muted line-through decoration-1" : ""}`}
                  >
                    {t.t}
                  </b>
                  <small className="text-[13px] text-muted">{t.d}</small>
                </span>
              </a>
            ))}
          </div>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3.5 min-[1101px]:grid-cols-4">
        <div className="rounded-[18px] border border-navy bg-navy p-4 text-white transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,23,42,.08)]">
          <small className="text-[13px] font-semibold text-[#CBD5E1]">Sales this month</small>
          <b className="mt-1.5 mb-0.5 block text-[clamp(22px,2.4vw,28px)] tracking-[-.02em]">
            {money(total)}
          </b>
          <span className="text-[12.5px] font-bold text-[#34D399]">
            {change !== null
              ? `${change >= 0 ? "↑" : "↓"} ${Math.abs(change)}% vs last month`
              : sales._count
                ? `${sales._count} paid order${sales._count === 1 ? "" : "s"}`
                : "Your first sale is one share away"}
          </span>
        </div>
        <a
          href="/dashboard/orders"
          className="rounded-[18px] border border-line bg-surface p-4 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,23,42,.08)]"
        >
          <small className="text-[13px] font-semibold text-muted">Orders this month</small>
          <b className="mt-1.5 mb-0.5 block text-[clamp(22px,2.4vw,28px)] tracking-[-.02em]">{orderCount}</b>
          <span className={`text-[12.5px] font-bold ${toShip ? "text-[#D97706]" : "text-emerald"}`}>
            {toShip
              ? `${toShip} need attention`
              : linkOrders
                ? `${linkOrders} from /w/ links`
                : "All caught up"}
          </span>
        </a>
        <a
          href="/dashboard/products"
          className="rounded-[18px] border border-line bg-surface p-4 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,23,42,.08)]"
        >
          <small className="text-[13px] font-semibold text-muted">Products</small>
          <b className="mt-1.5 mb-0.5 block text-[clamp(22px,2.4vw,28px)] tracking-[-.02em]">{products}</b>
          <span className="text-[12.5px] font-bold text-emerald">{visible} showing on your store</span>
        </a>
        <a
          href="/dashboard/reviews"
          className="rounded-[18px] border border-line bg-surface p-4 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,23,42,.08)]"
        >
          <small className="text-[13px] font-semibold text-muted">Rating</small>
          <b className="mt-1.5 mb-0.5 block text-[clamp(22px,2.4vw,28px)] tracking-[-.02em]">
            {rating._count ? `${(rating._avg.rating ?? 0).toFixed(1)} ★` : "–"}
          </b>
          <span className="text-[12.5px] font-bold text-emerald">
            {rating._count
              ? `${rating._count} verified review${rating._count === 1 ? "" : "s"}`
              : "No reviews yet"}
          </span>
        </a>
      </div>
      <section className="my-4 grid gap-3 rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <small className="block text-[12.5px] font-semibold text-muted">Trust status</small>
            <b className="text-[17px]">{trust.trusted ? "Trusted seller" : "Not verified yet"}</b>
          </div>
          <a
            className="inline-flex h-[42px] items-center rounded-xl border-[1.5px] border-line bg-surface px-3.5 text-sm font-bold text-ink transition hover:border-ink"
            href="/dashboard/trust"
          >
            Details
          </a>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/dashboard/settings?t=verify"
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-line bg-sub px-[11px] py-[5px] text-[12.5px] font-bold text-muted"
          >
            Verify identity
          </a>
          {me?.phoneVerifiedAt ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald/13 px-[11px] py-[5px] text-[12.5px] font-bold text-[#047857]">
              ✓ Phone verified
            </span>
          ) : (
            <a
              href="/dashboard/settings?t=profile"
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-line bg-sub px-[11px] py-[5px] text-[12.5px] font-bold text-muted"
            >
              Verify phone
            </a>
          )}
          {trust.trusted ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-[11px] py-[5px] text-[12.5px] font-bold text-[#92400E]">
              ★ Trusted seller
            </span>
          ) : null}
        </div>
        {trust.trusted ? null : (
          <div>
            <div className="mb-1.5 flex justify-between text-[13.5px]">
              <span>Trusted seller</span>
              <b>
                {met} of {trust.checks.length} rules met
              </b>
            </div>
            <i className="block h-2 overflow-hidden rounded-[9px] bg-sub">
              <em
                className="block h-full rounded-[9px] bg-emerald"
                style={{ width: `${(met / trust.checks.length) * 100}%` }}
              />
            </i>
            <small className="mt-1.5 block text-[12.5px] text-muted">
              {trust.checks
                .filter((c) => !c.ok)
                .map((c) => c.label)
                .join(" · ")}
            </small>
          </div>
        )}
      </section>
      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className={pn}>
          <h2 className="mb-3 flex items-center justify-between text-[17px] font-bold">
            Sales this week <small className="text-[12.5px] font-semibold text-muted">{store.currency}</small>
          </h2>
          <SalesChart days={days} fmt={money(0).replace(/[\d.,\s]/g, "")} />
        </div>
        <div className={pn}>
          <h2 className="mb-3 text-[17px] font-bold">Orders by delivery area</h2>
          {topAreas.length ? (
            topAreas.map(([a, p]) => (
              <div key={a} className="mb-3.5">
                <div className="mb-1.5 flex justify-between text-[13.5px] font-semibold">
                  <span>{a}</span>
                  <small className="text-muted">{p}%</small>
                </div>
                <i className="block h-[7px] overflow-hidden rounded bg-sub">
                  <b className="block h-full rounded bg-emerald" style={{ width: `${p}%` }} />
                </i>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted">Your first orders will show which areas buy the most.</p>
          )}
          <div className="mt-[18px]">
            <CopyLink url={url} />
          </div>
        </div>
      </div>
      <div className={`${pn} mt-3.5`}>
        <h2 className="mb-3 flex items-center justify-between text-[17px] font-bold">
          Recent orders
          <a href="/dashboard/orders" className="text-[13.5px] text-emerald">
            See all →
          </a>
        </h2>
        {recent.length ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="text-left text-[12.5px] text-muted">
                  <th className="border-b border-line px-1 py-2 font-semibold">Order</th>
                  <th className="border-b border-line px-1 py-2 font-semibold">Customer</th>
                  <th className="border-b border-line px-1 py-2 font-semibold">Came from</th>
                  <th className="border-b border-line px-1 py-2 font-semibold">Delivery</th>
                  <th className="border-b border-line px-1 py-2 text-right font-semibold">Total</th>
                  <th className="border-b border-line px-1 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((o) => {
                  const [bl, bt] = BADGE[o.status] ?? [o.status, "bg-sub"];
                  return (
                    <tr key={o.id}>
                      <td className="border-b border-line px-1 py-2.5">
                        <a href="/dashboard/orders" className="font-bold">
                          {o.reference}
                        </a>
                        <br />
                        <small className="text-muted">{ago(o.createdAt)}</small>
                      </td>
                      <td className="border-b border-line px-1 py-2.5">
                        <span className="flex items-center gap-2 font-bold">
                          <i className="grid size-[30px] flex-none place-items-center rounded-full bg-sub text-xs font-extrabold not-italic text-muted">
                            {o.customer.name[0]?.toUpperCase()}
                          </i>
                          {o.customer.name}
                        </span>
                      </td>
                      <td className="border-b border-line px-1 py-2.5 text-[12.5px] font-semibold text-muted">
                        {SOURCE[o.source] ?? "Store page"}
                      </td>
                      <td className="border-b border-line px-1 py-2.5">{o.deliveryZoneName || "Pickup"}</td>
                      <td className="border-b border-line px-1 py-2.5 text-right font-bold">
                        {money(o.total)}
                      </td>
                      <td className="border-b border-line px-1 py-2.5">
                        <span
                          className={`inline-block whitespace-nowrap rounded-[10px] px-2.5 py-[5px] text-xs font-extrabold ${bt}`}
                        >
                          {bl}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted">No orders yet. Share your link to get your first one.</p>
        )}
      </div>
    </main>
  );
}
