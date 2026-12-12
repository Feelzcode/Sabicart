import "server-only";
import { type CountryCode, toMajor } from "@sabicart/core";
import { getDb } from "@/server/db";
import { isOurImage, storageReady, uploadTicket } from "@/server/storage";
import { appUrl, checkOrderToken, OrderError, quiet } from "./core";
import { emailSellerBuyerPaid } from "./emails";

async function findOrder(slug: string, reference: string, token: string) {
  const order = await getDb().order.findFirst({
    where: { reference, store: { slug } },
    include: {
      items: true,
      customer: true,
      store: { include: { owner: { select: { email: true } } } },
    },
  });
  if (!order || !checkOrderToken(order.id, token)) throw new OrderError("We couldn't find that order.");
  return order;
}

/** Signed upload so the buyer can attach a transfer receipt straight to Cloudinary. */
export async function receiptTicket(slug: string, reference: string, token: string) {
  const o = await findOrder(slug, reference, token);
  if (!storageReady()) return null;
  return uploadTicket(`sabicart/receipts/${o.storeId}`);
}

/** The buyer says they've transferred the money (with or without a receipt photo). */
export async function buyerSaysPaid(
  slug: string,
  reference: string,
  token: string,
  receiptUrl: string | null,
) {
  const db = getDb();
  const o = await findOrder(slug, reference, token);
  if (o.status !== "AWAITING_PAYMENT") return { ok: true };
  if (receiptUrl && !isOurImage(receiptUrl))
    throw new OrderError("That receipt upload didn't work. Please try again.");
  const already = await db.paymentReceipt.count({ where: { orderId: o.id } });
  if (already >= 5) return { ok: true };
  await db.paymentReceipt.create({ data: { orderId: o.id, imageUrl: receiptUrl ?? "" } });
  const to = [...new Set([o.store.owner.email, o.store.supportEmail].filter(Boolean) as string[])];
  const mail = {
    ...o,
    store: {
      name: o.store.name,
      country: o.store.country,
      whatsapp: o.store.whatsapp,
      supportEmail: o.store.supportEmail,
    },
  };
  await Promise.all(
    to.map((t) => quiet(emailSellerBuyerPaid(t, mail, `${appUrl()}/dashboard/orders`, receiptUrl))),
  );
  return { ok: true };
}

/** The buyer is back from Paystack: ask Paystack (never trust the page) and report the result. */
export async function checkOnlinePayment(slug: string, reference: string, token: string) {
  const o = await findOrder(slug, reference, token);
  const track = `${appUrl()}/track/${o.id}?k=${token}`;
  if (o.status !== "AWAITING_PAYMENT" && o.status !== "CANCELLED")
    return {
      status: "paid" as const,
      reference: o.reference,
      total: toMajor(o.total, o.store.country as CountryCode),
      track,
    };
  const { confirmPayment } = await import("@/server/payments");
  const pay = await getDb().payment.findFirst({
    where: { orderId: o.id, purpose: "ORDER" },
    orderBy: { createdAt: "desc" },
  });
  const r = pay ? await confirmPayment(pay.reference) : "unknown";
  if (r === "paid")
    return {
      status: "paid" as const,
      reference: o.reference,
      total: toMajor(o.total, o.store.country as CountryCode),
      track,
    };
  const expired = o.status === "CANCELLED" || (o.holdExpiresAt !== null && o.holdExpiresAt < new Date());
  return {
    status: expired
      ? ("expired" as const)
      : r === "failed"
        ? ("failed" as const)
        : r === "cancelled"
          ? ("cancelled" as const)
          : ("pending" as const),
    reference: o.reference,
    total: toMajor(o.total, o.store.country as CountryCode),
  };
}

/**
 * Try again after a failed or cancelled payment: a new Paystack payment for the same order,
 * at the same server price. Checks the last attempt first so nobody pays twice.
 */
export async function retryOnlinePayment(slug: string, reference: string, token: string, returnBase: string) {
  const o = await findOrder(slug, reference, token);
  const now = await checkOnlinePayment(slug, reference, token);
  if (now.status === "paid") return { status: "paid" as const, track: now.track };
  if (now.status === "expired")
    throw new OrderError("This order has expired. Please place your order again.");
  if (o.paymentMethod !== "PAYSTACK") throw new OrderError("This order isn't paid online.");
  const { startOnlinePayment } = await import("@/server/payments");
  const payUrl = await startOnlinePayment(
    o.id,
    `${returnBase}?paid=${encodeURIComponent(o.reference)}&t=${token}`,
  );
  return { status: "redirect" as const, payUrl };
}
