import { type CountryCode, formatMoney, lineDetail } from "@sabicart/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { shipLine } from "@/lib/ship";
import { getDb } from "@/server/db";
import { payLink } from "@/server/delivery";
import { getPrimaryStore, requireUser } from "@/server/session";
import { imageUrl } from "@/server/storage";
import { type CardOrder, OrderCard } from "./order-card";

export const metadata: Metadata = { title: "Orders" };

const TABS = [
  ["toship", "To ship", ["AWAITING_PAYMENT", "PAID", "PACKED"]],
  ["shipped", "Shipped", ["SHIPPED"]],
  ["delivered", "Delivered", ["DELIVERED"]],
  ["refunds", "Refunds", ["CANCELLED"]],
  ["all", "All", null],
] as const;
/** Refunds still in progress on cancelled orders. */
const OPEN_REFUNDS = ["PROCESSING", "FAILED", "SELLER_TO_REFUND", "SELLER_SENT", "DISPUTED"] as const;

function ago(d: Date) {
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24);
  return days === 1 ? "Yesterday" : d.toLocaleDateString("en-NG", { day: "numeric", month: "short" });
}

export default async function Orders({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const user = await requireUser("/dashboard/orders");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const { f = "toship" } = await searchParams;
  const tab = TABS.find((t) => t[0] === f) ?? TABS[0];
  const db = getDb();
  const { expireHolds } = await import("@/server/payments");
  await expireHolds(store.id);
  // Online orders only reach the seller once Paystack confirms the payment.
  const notPaying = { NOT: { paymentMethod: "PAYSTACK" as const, paidAt: null } };
  const [orders, counts] = await Promise.all([
    db.order.findMany({
      where: {
        storeId: store.id,
        ...notPaying,
        ...(tab[2] ? { status: { in: [...tab[2]] } } : {}),
        ...(tab[0] === "refunds" ? { refundStatus: { in: [...OPEN_REFUNDS] } } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { items: true, customer: true, receipts: { orderBy: { createdAt: "desc" } }, shipment: true },
    }),
    db.order.groupBy({ by: ["status"], where: { storeId: store.id, ...notPaying }, _count: true }),
  ]);
  const refunds = await db.order.count({
    where: { storeId: store.id, status: "CANCELLED", refundStatus: { in: [...OPEN_REFUNDS] } },
  });
  const sellerRefunds = await db.order.count({
    where: { storeId: store.id, refundStatus: { in: ["SELLER_TO_REFUND", "DISPUTED"] } },
  });
  const n = (sts: readonly string[] | null, k?: string) =>
    k === "refunds"
      ? refunds
      : counts.filter((c) => !sts || sts.includes(c.status)).reduce((a, c) => a + c._count, 0);
  const money = (v: number) => formatMoney(v, store.country as CountryCode);
  const dayAgo = Date.now() - 864e5;
  const late = orders.filter(
    (o) =>
      (o.status === "PAID" || o.status === "PACKED") &&
      (!o.deliveryStatus || o.deliveryStatus === "PAID") &&
      (o.deliveryPaidAt ?? o.paidAt ?? o.createdAt).getTime() < dayAgo,
  );
  const cards: CardOrder[] = orders.map((o) => ({
    id: o.id,
    reference: o.reference,
    when: ago(o.createdAt),
    status: o.status,
    method: o.paymentMethod,
    late: late.includes(o),
    total: money(o.total),
    totalPlain: money(o.total),
    customer: o.customer.name,
    phone: o.customer.phone,
    email: o.customer.email,
    zone: o.deliveryZoneName,
    address: o.address,
    note: o.note,
    receipts: o.receipts.filter((r) => r.purpose === "ORDER").map((r) => r.imageUrl),
    buyerSaysPaid: o.receipts.some((r) => r.purpose === "ORDER"),
    delivery: {
      method: o.deliveryMethod,
      status: o.deliveryStatus,
      due: o.deliveryDue ? money(o.deliveryDue) : null,
      courier: o.deliveryCourier,
      eta: o.deliveryEta,
      note: o.deliveryNote,
      ref: o.deliveryRef,
      range: o.deliveryRange,
      until: o.deliveryDueAt
        ? o.deliveryDueAt.toLocaleString("en-GB", {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "numeric",
            minute: "2-digit",
            timeZone: "Africa/Lagos",
          })
        : null,
      receipts: o.receipts.filter((r) => r.purpose === "DELIVERY" && r.imageUrl).map((r) => r.imageUrl),
      link: o.deliveryStatus ? payLink(o) : null,
    },
    refund: o.refundStatus ? { status: o.refundStatus, amount: money(o.refundAmount ?? o.total) } : null,
    holdLeft: o.holdExpiresAt
      ? Math.max(0, Math.round((o.holdExpiresAt.getTime() - Date.now()) / 3_600_000))
      : null,
    ship: o.shipment
      ? shipLine({
          method: o.shipment.method,
          carrier: o.shipment.carrier,
          contact: o.shipment.contact,
          eta: o.shipment.tracking,
        })
      : null,
    items: o.items.map((i) => ({
      name: i.name,
      q: i.quantity,
      opts: lineDetail(i.options, i.config, money).picks,
      answers: lineDetail(i.options, i.config).answers,
      price: money(i.unitPrice * i.quantity),
      img: i.imageUrl ? imageUrl(i.imageUrl, 160) : null,
    })),
  }));
  const first = late[0];
  const openCases = await getDb().case.count({
    where: { storeId: store.id, stage: { in: ["OPEN", "DECLINED"] } },
  });
  return (
    <main className="mx-auto grid max-w-6xl gap-4 p-5 sm:p-8">
      <header>
        <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">Orders</h1>
        <p className="text-muted">New orders also arrive in your email.</p>
        <nav className="mt-2 flex gap-3 text-sm font-semibold text-emerald-deep lg:hidden">
          <a href="/dashboard/problems">Problems</a>
          <a href="/dashboard/reviews">Reviews &amp; trust</a>
        </nav>
      </header>
      {openCases ? (
        <a
          href="/dashboard/problems"
          className="flex flex-wrap items-center gap-3 rounded-card border border-amber-200 bg-amber-50 p-4"
        >
          <span aria-hidden className="text-xl">
            ⚠️
          </span>
          <div className="min-w-0 flex-1">
            <b className="text-amber-950">
              {openCases === 1 ? "1 buyer reported a problem" : `${openCases} buyers reported a problem`}
            </b>
            <p className="text-sm text-amber-950/80">
              Reply and offer a fix before they ask KobaCart to step in.
            </p>
          </div>
        </a>
      ) : null}
      {sellerRefunds ? (
        <a
          href="/dashboard/orders?f=refunds"
          className="flex flex-wrap items-center gap-3 rounded-card border border-red-200 bg-red-50 p-4"
        >
          <span aria-hidden className="text-xl">
            ↩️
          </span>
          <div className="min-w-0 flex-1">
            <b className="text-red-900">
              {sellerRefunds === 1
                ? "1 buyer is waiting for a refund from you"
                : `${sellerRefunds} buyers are waiting for a refund from you`}
            </b>
            <p className="text-sm text-red-900/80">
              They paid you by direct transfer and the order was cancelled. Send the money back, then tap
              “I’ve refunded”.
            </p>
          </div>
        </a>
      ) : null}
      {first ? (
        <div className="flex flex-wrap items-center gap-3 rounded-card border border-amber-300 bg-amber-50 p-4">
          <span aria-hidden className="text-xl">
            ⏰
          </span>
          <div className="min-w-0 flex-1">
            <b className="text-amber-900">
              {late.length === 1
                ? `#${first.reference} is waiting to ship`
                : `${late.length} paid orders are waiting to ship`}
            </b>
            <p className="text-sm text-amber-900/80">
              Paid more than a day ago. Ship soon so your buyer isn't left waiting.
            </p>
          </div>
        </div>
      ) : null}
      <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Filter orders">
        {TABS.map(([k, label, sts]) => (
          <a
            key={k}
            href={`/dashboard/orders?f=${k}`}
            aria-current={k === tab[0]}
            className="flex-none rounded-button border border-line bg-surface px-4 py-2 text-sm font-bold transition hover:border-slate-400 aria-[current=true]:border-navy aria-[current=true]:bg-navy aria-[current=true]:text-white"
          >
            {label} ({n(sts, k)})
          </a>
        ))}
      </nav>
      {cards.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {cards.map((o) => (
            <OrderCard key={o.id} o={o} />
          ))}
        </div>
      ) : (
        <div className="rounded-card border border-dashed border-line bg-surface p-10 text-center text-muted">
          {tab[0] === "toship"
            ? "No orders waiting. New orders show up here and in your email."
            : "Nothing here right now."}
        </div>
      )}
    </main>
  );
}
