import { type CountryCode, formatMoney } from "@sabicart/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db";
import { checkOrderToken } from "@/server/orders/core";
import { imageUrl } from "@/server/storage";
import { PayView } from "./pay-view";

export const metadata: Metadata = { title: "Delivery fee", robots: { index: false } };
export const dynamic = "force-dynamic";

/** www.kobacart.com/pay/<order>?k=<token>: the buyer pays a delivery fee sent after the order, or cancels. */
export default async function DeliveryFeePage({
  params,
  searchParams,
}: {
  params: Promise<{ ref: string }>;
  searchParams: Promise<{ k?: string; back?: string }>;
}) {
  const { ref } = await params;
  const { k = "", back } = await searchParams;
  const reference = decodeURIComponent(ref);
  const db = getDb();
  const { expireDeliveryFees } = await import("@/server/delivery");
  const o = await db.order.findUnique({ where: { reference }, select: { id: true, storeId: true } });
  if (!o || !checkOrderToken(o.id, k)) notFound();
  await expireDeliveryFees(o.storeId);
  if (back) {
    // Back from Paystack: ask Paystack, never trust the page.
    const pay = await db.payment.findFirst({
      where: { orderId: o.id, purpose: "DELIVERY" },
      orderBy: { createdAt: "desc" },
    });
    if (pay) await (await import("@/server/payments")).confirmPayment(pay.reference);
  }
  const order = await db.order.findUniqueOrThrow({
    where: { id: o.id },
    include: { items: true, customer: true, store: { include: { paymentSetting: true } } },
  });
  const { channels, planOfOwner } = await import("@/server/payments");
  const { getFeatures } = await import("@/server/billing");
  const [plan, feats] = await Promise.all([planOfOwner(order.store.ownerId), getFeatures()]);
  const ch = channels(order.store.paymentSetting, plan);
  const bank = ch.transferBank
    ? ((order.store.paymentSetting?.manualBank as {
        bankName: string;
        accountNumber: string;
        accountName: string;
      } | null) ?? null)
    : null;
  const money = (v: number) => formatMoney(v, order.store.country as CountryCode);
  return (
    <PayView
      k={k}
      o={{
        reference: order.reference,
        store: order.store.name,
        wa: order.store.whatsapp ? order.store.whatsapp.replace(/\D/g, "") : null,
        first: order.customer.name.split(" ")[0] ?? order.customer.name,
        email: order.customer.email,
        items: order.items.map((i) => ({
          name: i.name,
          q: i.quantity,
          opts: Object.values((i.options as Record<string, string>) ?? {}).join(", "),
          img: i.imageUrl ? imageUrl(i.imageUrl, 160) : null,
        })),
        paid: money(order.total - (order.deliveryStatus === "PAID" ? (order.deliveryDue ?? 0) : 0)),
        status: order.status,
        delivery: {
          status: order.deliveryStatus,
          option: order.deliveryZoneName,
          to: order.address,
          courier: order.deliveryCourier,
          eta: order.deliveryEta,
          note: order.deliveryNote,
          ref: order.deliveryRef,
          fee: order.deliveryDue ? money(order.deliveryDue) : null,
          until: order.deliveryDueAt
            ? order.deliveryDueAt.toLocaleString("en-GB", {
                weekday: "short",
                day: "numeric",
                month: "short",
                hour: "numeric",
                minute: "2-digit",
                timeZone: "Africa/Lagos",
              })
            : null,
        },
        refund: order.refundStatus
          ? { status: order.refundStatus, amount: money(order.refundAmount ?? order.total) }
          : null,
        paidBy: order.paymentMethod,
        online: ch.online,
        own: order.store.paymentSetting?.mode === "OWN_PAYSTACK",
        protect: feats.protect === "live",
        bank,
        back: Boolean(back),
      }}
    />
  );
}
