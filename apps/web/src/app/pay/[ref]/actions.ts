"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/server/db";
import { appUrl, checkOrderToken } from "@/server/orders/core";
import { isOurImage, storageReady, uploadTicket } from "@/server/storage";

type R = { ok: true; url?: string; ticket?: unknown } | { ok: false; error: string };

async function find(reference: string, k: string) {
  const o = await getDb().order.findUnique({ where: { reference } });
  if (!o || !checkOrderToken(o.id, k)) return null;
  return o;
}

const done = (reference: string): R => {
  revalidatePath(`/pay/${reference}`);
  return { ok: true };
};

/** Start paying the delivery fee online (Paystack, through the store's own payment account). */
export async function payOnline(reference: string, k: string): Promise<R> {
  const o = await find(reference, k);
  if (!o) return { ok: false, error: "We couldn't find that order." };
  if (o.deliveryStatus !== "SENT")
    return { ok: false, error: "This delivery fee isn't waiting for payment any more." };
  try {
    const { startDeliveryPayment } = await import("@/server/delivery");
    const url = await startDeliveryPayment(
      o.id,
      `${appUrl()}/pay/${encodeURIComponent(o.reference)}?k=${k}&back=1`,
    );
    return { ok: true, url };
  } catch (e) {
    console.error("[delivery pay]", e);
    return { ok: false, error: "Online payment isn't working right now. Please try again in a few minutes." };
  }
}

export async function receiptUpload(reference: string, k: string): Promise<R> {
  const o = await find(reference, k);
  if (!o || !storageReady()) return { ok: true };
  return { ok: true, ticket: uploadTicket(`sabicart/receipts/${o.storeId}`) };
}

export async function sentTransfer(reference: string, k: string, receiptUrl: string | null): Promise<R> {
  const o = await find(reference, k);
  if (!o) return { ok: false, error: "We couldn't find that order." };
  if (receiptUrl && !isOurImage(receiptUrl))
    return { ok: false, error: "That receipt upload didn't work. Please try again." };
  const { buyerSentDeliveryTransfer } = await import("@/server/delivery");
  await buyerSentDeliveryTransfer(o.id, receiptUrl);
  return done(reference);
}

export async function cancelOrder(reference: string, k: string): Promise<R> {
  const o = await find(reference, k);
  if (!o) return { ok: false, error: "We couldn't find that order." };
  if (o.deliveryStatus !== "SENT")
    return { ok: false, error: "This order can't be cancelled from here any more." };
  const { cancelForDeliveryFee } = await import("@/server/delivery");
  await cancelForDeliveryFee(o.id, false);
  return done(reference);
}

export async function refundAnswer(reference: string, k: string, got: boolean): Promise<R> {
  const o = await find(reference, k);
  if (!o) return { ok: false, error: "We couldn't find that order." };
  const d = await import("@/server/delivery");
  if (got) await d.buyerConfirmsRefund(o.id);
  else await d.reportRefundDispute(o.id);
  return done(reference);
}
