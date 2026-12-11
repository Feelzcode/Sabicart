import "server-only";
import { type CountryCode, formatMoney } from "@sabicart/core";
import { getDb } from "@/server/db";
import { sendEmail } from "@/server/email";
import { appUrl, orderToken, quiet } from "@/server/orders/core";
import {
  emailBuyerDeliveryFee,
  emailBuyerRefund,
  emailSellerDeliveryUpdate,
  type MailOrder,
} from "@/server/orders/emails";
import { paystackPost } from "@/server/paystack";

/** How long the buyer has to pay a delivery fee sent after the order. */
export const DELIVERY_FEE_HOURS = 48;

export const METHOD_LABEL = {
  FIXED: "Fixed fee",
  QUOTE: "Fee confirmed after order",
  RIDER: "Buyer pays the rider",
  PICKUP: "Pickup",
} as const;

export function rangeText(lo: number | null, hi: number | null, country: CountryCode) {
  const m = (n: number) => formatMoney(n, country);
  if (lo && hi) return `${m(lo)}–${m(hi)}`;
  if (lo) return `from ${m(lo)}`;
  if (hi) return `up to ${m(hi)}`;
  return null;
}

/** The buyer's page for paying a delivery fee. */
export const payLink = (o: { id: string; reference: string }) =>
  `${appUrl()}/pay/${encodeURIComponent(o.reference)}?k=${orderToken(o.id)}`;

export async function loadMailOrder(orderId: string) {
  const o = await getDb().order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true, customer: true, store: { include: { owner: { select: { email: true } } } } },
  });
  const mail: MailOrder = {
    ...o,
    store: {
      name: o.store.name,
      country: o.store.country,
      whatsapp: o.store.whatsapp,
      supportEmail: o.store.supportEmail,
    },
  };
  const sellerTo = [...new Set([o.store.owner.email, o.store.supportEmail].filter(Boolean) as string[])];
  return { o, mail, sellerTo };
}

const admins = () =>
  (process.env.ADMIN_EMAILS ?? "")
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

async function tellAdmins(subject: string, text: string) {
  await Promise.all(
    admins().map((to) => quiet(sendEmail({ to, subject, text, html: `<pre>${text}</pre>` }))),
  );
}

/**
 * The product payment for an order that is being cancelled goes back to the buyer.
 * Paystack payments: KobaCart asks Paystack for a refund (with the seller's own key for own Paystack),
 * and the order only shows Refunded once Paystack confirms. Direct transfers: only the seller can send it back.
 */
export async function startRefund(orderId: string, why: string, partial?: number) {
  const db = getDb();
  const o = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  // The items and any fixed delivery fee (a later delivery fee was never paid), or a part of it.
  const amount = partial && partial < o.total ? partial : o.total;
  if (o.paymentMethod !== "PAYSTACK") {
    await db.order.update({
      where: { id: o.id },
      data: {
        refundStatus: "SELLER_TO_REFUND",
        refundAmount: amount,
        refundNote: why,
        refundUpdatedAt: new Date(),
      },
    });
    return "seller" as const;
  }
  const pay = await db.payment.findFirst({
    where: { orderId: o.id, purpose: "ORDER", status: "SUCCESS" },
    orderBy: { createdAt: "desc" },
  });
  const { secretFor, settingsFor } = await import("@/server/payments");
  const ps = await settingsFor(o.storeId);
  let ok = false;
  if (pay && ps)
    try {
      await paystackPost(
        "/refund",
        { transaction: pay.reference, ...(amount < pay.amount ? { amount } : {}) },
        secretFor(ps),
      );
      ok = true;
    } catch (e) {
      console.error("[refund]", o.reference, e);
    }
  await db.order.update({
    where: { id: o.id },
    data: {
      refundStatus: ok ? "PROCESSING" : "FAILED",
      refundAmount: amount,
      refundNote: why,
      refundUpdatedAt: new Date(),
    },
  });
  if (!ok)
    await tellAdmins(
      `Refund needs attention: ${o.reference}`,
      `Paystack didn't accept the refund for order ${o.reference} (${formatMoney(amount, "NG")}).\nReason for refund: ${why}\nPlease refund it by hand and update the order.`,
    );
  return ok ? ("processing" as const) : ("failed" as const);
}

/** Cancels a paid order whose delivery fee wasn't paid (buyer chose to, or the 48 hours ran out). */
export async function cancelForDeliveryFee(orderId: string, expired: boolean) {
  const db = getDb();
  const o = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  if (o.status !== "PAID" || !o.deliveryStatus || o.deliveryStatus === "PAID") return false;
  const now = new Date();
  const r = await db.order.updateMany({
    where: { id: o.id, status: "PAID" },
    data: { status: "CANCELLED", cancelledAt: now, deliveryDueAt: null },
  });
  if (!r.count) return false;
  for (const it of o.items)
    if (it.productId)
      await db.product.updateMany({
        where: { id: it.productId, trackStock: true },
        data: { stock: { increment: it.quantity } },
      });
  const why = expired
    ? "Delivery fee not paid within 48 hours"
    : "Buyer cancelled instead of paying the delivery fee";
  await startRefund(o.id, why);
  const { mail, sellerTo, o: fresh } = await loadMailOrder(o.id);
  await Promise.all([
    quiet(emailBuyerRefund(mail, fresh.refundStatus ?? "PROCESSING", expired)),
    ...sellerTo.map((to) =>
      quiet(emailSellerDeliveryUpdate(to, mail, expired ? "EXPIRED" : "CANCELLED", fresh.refundStatus)),
    ),
  ]);
  return true;
}

/** Delivery fees not paid in time: cancel and refund. Orders where the buyer says they transferred wait for the seller. */
export async function expireDeliveryFees(storeId?: string) {
  const due = await getDb().order.findMany({
    where: {
      status: "PAID",
      deliveryStatus: "SENT",
      deliveryDueAt: { lt: new Date() },
      ...(storeId ? { storeId } : {}),
    },
    select: { id: true },
    take: 50,
  });
  for (const o of due)
    await cancelForDeliveryFee(o.id, true).catch((e) => console.error("[expire delivery]", e));
}

/** A delivery fee was paid (Paystack confirmed it, or the seller confirmed a transfer). Acts once. */
export async function markDeliveryPaid(orderId: string, amount: number) {
  const db = getDb();
  const now = new Date();
  const o = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  const r = await db.order.updateMany({
    where: { id: orderId, deliveryStatus: { in: ["SENT", "CHECKING"] } },
    data: {
      deliveryStatus: "PAID",
      deliveryPaidAt: now,
      deliveryDueAt: null,
      deliveryFee: { increment: amount },
      total: { increment: amount },
    },
  });
  if (!r.count) return false;
  await db.paymentReceipt.updateMany({
    where: { orderId, purpose: "DELIVERY", decision: "PENDING" },
    data: { decision: "CONFIRMED", reviewedAt: now },
  });
  const { mail, sellerTo } = await loadMailOrder(o.id);
  await Promise.all([
    quiet(emailBuyerDeliveryFee(mail, "PAID")),
    ...sellerTo.map((to) => quiet(emailSellerDeliveryUpdate(to, mail, "PAID", null))),
  ]);
  return true;
}

/** Paystack webhook: refund.processed / refund.failed for a store payment. */
export async function onRefundEvent(event: string, txnReference: string | undefined) {
  if (!txnReference) return;
  const db = getDb();
  const pay = await db.payment.findUnique({ where: { reference: txnReference } });
  if (!pay?.orderId) return;
  if (event === "refund.processed") {
    await db.payment.update({ where: { id: pay.id }, data: { status: "REVERSED" } });
    const r = await db.order.updateMany({
      where: { id: pay.orderId, refundStatus: { in: ["PROCESSING", "FAILED"] } },
      data: { refundStatus: "REFUNDED", refundUpdatedAt: new Date() },
    });
    if (r.count) {
      const { mail } = await loadMailOrder(pay.orderId);
      await quiet(emailBuyerRefund(mail, "REFUNDED", false));
    }
  } else if (event === "refund.failed") {
    const r = await db.order.updateMany({
      where: { id: pay.orderId, refundStatus: "PROCESSING" },
      data: { refundStatus: "FAILED", refundUpdatedAt: new Date() },
    });
    if (r.count)
      await tellAdmins(
        "Refund failed on Paystack",
        `Payment ${txnReference}: Paystack says the refund failed. Please handle it by hand.`,
      );
  }
}

/** The buyer says the seller's refund hasn't arrived: KobaCart support takes it from here. */
export async function reportRefundDispute(orderId: string) {
  const db = getDb();
  const r = await db.order.updateMany({
    where: { id: orderId, refundStatus: { in: ["SELLER_TO_REFUND", "SELLER_SENT"] } },
    data: { refundStatus: "DISPUTED", refundUpdatedAt: new Date() },
  });
  if (!r.count) return;
  const { o, mail, sellerTo } = await loadMailOrder(orderId);
  await Promise.all([
    tellAdmins(
      `Refund dispute: ${o.reference}`,
      `Buyer ${o.customer.name} (${o.customer.email ?? o.customer.phone}) says the refund for ${o.reference} from ${o.store.name} hasn't arrived.\nSeller: ${sellerTo.join(", ")}\nAmount: ${formatMoney(o.refundAmount ?? o.total, o.store.country as CountryCode)}`,
    ),
    ...sellerTo.map((to) => quiet(emailSellerDeliveryUpdate(to, mail, "DISPUTED", "DISPUTED"))),
  ]);
}

/** A delivery payment arrived for an order that no longer wants it: give it straight back. */
export async function refundStrayDelivery(reference: string, storeId: string) {
  const { secretFor, settingsFor } = await import("@/server/payments");
  const ps = await settingsFor(storeId);
  try {
    if (!ps) throw new Error("no payment settings");
    await paystackPost("/refund", { transaction: reference }, secretFor(ps));
  } catch (e) {
    console.error("[refund stray delivery]", reference, e);
    await tellAdmins(
      "Delivery fee paid on a closed order",
      `Payment ${reference} paid a delivery fee for an order that was already cancelled or paid, and the automatic refund didn't go through. Please refund it by hand.`,
    );
  }
}

type SellerOrder = { id: string; storeId: string };

/** The seller sends the delivery fee for a "fee confirmed after order" order. Courier and time are required. */
export async function sendDeliveryFee(
  o: SellerOrder,
  input: { fee: number; courier: string; eta: string; note: string },
) {
  const db = getDb();
  const cur = await db.order.findUniqueOrThrow({ where: { id: o.id } });
  if (cur.status !== "PAID" && cur.status !== "PACKED") return "This order isn't paid yet, or has moved on.";
  if (cur.deliveryStatus !== "NEEDED" && cur.deliveryStatus !== "SENT")
    return cur.deliveryStatus === "PAID"
      ? "The buyer has already paid this delivery fee. It can't be changed."
      : "The buyer says they've already transferred. Check your bank first.";
  const due = new Date(Date.now() + DELIVERY_FEE_HOURS * 3_600_000);
  const r = await db.order.updateMany({
    where: { id: o.id, deliveryStatus: { in: ["NEEDED", "SENT"] } },
    data: {
      deliveryStatus: "SENT",
      deliveryDue: input.fee,
      deliveryCourier: input.courier,
      deliveryEta: input.eta,
      deliveryNote: input.note || null,
      deliveryRef: cur.deliveryRef ?? `${cur.reference}-DEL`,
      deliverySentAt: new Date(),
      deliveryDueAt: due,
    },
  });
  if (!r.count) return "This order has moved on. Refresh the page.";
  // A link opened before the change must not take the old amount.
  await db.payment.updateMany({
    where: { orderId: o.id, purpose: "DELIVERY", status: "PENDING" },
    data: { status: "FAILED" },
  });
  const { mail } = await loadMailOrder(o.id);
  await quiet(emailBuyerDeliveryFee(mail, "SENT", payLink(cur)));
  return null;
}

/** Starts the Paystack payment for a delivery fee, through the same account as the store's online payments. */
export async function startDeliveryPayment(orderId: string, returnUrl: string) {
  const db = getDb();
  const o = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { customer: true, store: true },
  });
  if (o.deliveryStatus !== "SENT" || !o.deliveryDue || !o.deliveryRef) throw new Error("Nothing to pay");
  const { ensureSubaccount, secretFor, settingsFor } = await import("@/server/payments");
  const ps = await settingsFor(o.storeId);
  if (!ps) throw new Error("Online payment isn't set up");
  const { randomToken } = await import("@/server/crypto");
  const reference = `SC_${o.deliveryRef}_${randomToken(6).replace(/[^A-Za-z0-9]/g, "")}`;
  const body: Record<string, unknown> = {
    email: o.customer.email,
    amount: o.deliveryDue,
    currency: o.currency,
    reference,
    callback_url: returnUrl,
    metadata: { order_id: o.id, order_reference: o.reference, purpose: "delivery", store: o.store.slug },
  };
  if (ps.mode === "SABI_PAY") {
    body.subaccount = await ensureSubaccount(ps, o.store);
    body.transaction_charge = 0; // no KobaCart fee on delivery
    body.bearer = "subaccount";
  }
  const init = await paystackPost<{ authorization_url: string }>(
    "/transaction/initialize",
    body,
    secretFor(ps),
  );
  await db.payment.create({
    data: {
      storeId: o.storeId,
      orderId: o.id,
      mode: ps.mode,
      purpose: "DELIVERY",
      reference,
      amount: o.deliveryDue,
      currency: o.currency,
    },
  });
  return init.authorization_url;
}

/** The buyer says they transferred the delivery fee straight to the seller. */
export async function buyerSentDeliveryTransfer(orderId: string, receiptUrl: string | null) {
  const db = getDb();
  const r = await db.order.updateMany({
    where: { id: orderId, status: "PAID", deliveryStatus: "SENT" },
    data: { deliveryStatus: "CHECKING" },
  });
  if (!r.count) return;
  if (receiptUrl)
    await db.paymentReceipt.create({ data: { orderId, imageUrl: receiptUrl, purpose: "DELIVERY" } });
  const { mail, sellerTo } = await loadMailOrder(orderId);
  await Promise.all(sellerTo.map((to) => quiet(emailSellerDeliveryUpdate(to, mail, "CHECKING", null))));
}

/** Seller checked their bank: the delivery transfer did / didn't arrive. */
export async function sellerCheckedDeliveryTransfer(o: SellerOrder, received: boolean) {
  const db = getDb();
  const cur = await db.order.findUniqueOrThrow({ where: { id: o.id } });
  if (cur.deliveryStatus !== "CHECKING") return "This has already been handled. Refresh the page.";
  if (received) {
    await markDeliveryPaid(o.id, cur.deliveryDue ?? 0);
    return null;
  }
  // Not there: the buyer gets the link back with a fresh 48 hours.
  await db.order.update({
    where: { id: o.id },
    data: { deliveryStatus: "SENT", deliveryDueAt: new Date(Date.now() + DELIVERY_FEE_HOURS * 3_600_000) },
  });
  await db.paymentReceipt.updateMany({
    where: { orderId: o.id, purpose: "DELIVERY", decision: "PENDING" },
    data: { decision: "REJECTED", reviewedAt: new Date() },
  });
  const { mail } = await loadMailOrder(o.id);
  await quiet(emailBuyerDeliveryFee(mail, "SENT", payLink(cur)));
  return null;
}

/** Seller says they've sent the refund for a direct-transfer order; the buyer is asked to confirm. */
export async function sellerRefunded(o: SellerOrder) {
  const db = getDb();
  const r = await db.order.updateMany({
    where: { id: o.id, refundStatus: "SELLER_TO_REFUND" },
    data: { refundStatus: "SELLER_SENT", refundUpdatedAt: new Date() },
  });
  if (!r.count) return "This refund has already moved on. Refresh the page.";
  const { mail } = await loadMailOrder(o.id);
  await quiet(emailBuyerRefund(mail, "SELLER_SENT", false));
  return null;
}

/** The buyer confirms the seller's refund arrived. */
export async function buyerConfirmsRefund(orderId: string) {
  const db = getDb();
  const r = await db.order.updateMany({
    where: { id: orderId, refundStatus: { in: ["SELLER_TO_REFUND", "SELLER_SENT", "DISPUTED"] } },
    data: { refundStatus: "REFUNDED", refundUpdatedAt: new Date() },
  });
  if (!r.count) return;
  const { mail, sellerTo } = await loadMailOrder(orderId);
  await Promise.all(
    sellerTo.map((to) => quiet(emailSellerDeliveryUpdate(to, mail, "REFUND_OK", "REFUNDED"))),
  );
}
