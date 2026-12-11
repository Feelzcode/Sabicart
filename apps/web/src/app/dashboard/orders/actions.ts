"use server";

import { assertTransition, type OrderStatus } from "@sabicart/core";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { shipLine } from "@/lib/ship";
import { getDb } from "@/server/db";
import { quiet } from "@/server/orders/core";
import { emailBuyerUpdate } from "@/server/orders/emails";
import { getPrimaryStore, requireUser } from "@/server/session";

const Ship = z.object({
  method: z.enum(["RIDER", "WAYBILL", "PICKUP"]),
  carrier: z.string().trim().max(80).optional().default(""),
  contact: z.string().trim().max(60).optional().default(""),
  eta: z.string().trim().max(40).optional().default(""),
});
export type ShipInput = z.input<typeof Ship>;

type Result = { ok: true } | { ok: false; error: string };

/** Moves an order along: confirm payment, ship, deliver or cancel. Emails the buyer each time. */
export async function updateOrder(orderId: string, to: OrderStatus, ship?: ShipInput): Promise<Result> {
  const user = await requireUser("/dashboard/orders");
  const store = await getPrimaryStore(user.id);
  if (!store) return { ok: false, error: "No store found." };
  const db = getDb();
  const order = await db.order.findFirst({
    where: { id: orderId, storeId: store.id },
    include: { items: true, customer: true },
  });
  if (!order) return { ok: false, error: "Order not found." };
  try {
    assertTransition(order.status, to);
  } catch {
    return { ok: false, error: "This order has already moved on. Refresh the page." };
  }
  if (to === "SHIPPED" && order.deliveryStatus && order.deliveryStatus !== "PAID")
    return { ok: false, error: "Wait until the buyer has paid the delivery fee." };
  const s = to === "SHIPPED" ? Ship.safeParse(ship ?? {}) : null;
  if (s && !s.success) return { ok: false, error: "Please check the delivery details." };
  const now = new Date();
  await db.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: to,
        ...(to === "PAID" ? { paidAt: now, holdExpiresAt: null } : {}),
        ...(to === "SHIPPED" ? { shippedAt: now, paidAt: order.paidAt ?? now } : {}),
        ...(to === "DELIVERED" ? { deliveredAt: now } : {}),
        ...(to === "CANCELLED" ? { cancelledAt: now, holdExpiresAt: null } : {}),
      },
    });
    if (to === "PAID")
      await tx.paymentReceipt.updateMany({
        where: { orderId: order.id, decision: "PENDING" },
        data: { decision: "CONFIRMED", reviewedBy: user.id, reviewedAt: now },
      });
    if (to === "SHIPPED" && s?.success)
      await tx.shipment.upsert({
        where: { orderId: order.id },
        create: {
          orderId: order.id,
          method: s.data.method,
          carrier: s.data.carrier || null,
          contact: s.data.contact || null,
          tracking: s.data.eta || null,
        },
        update: {
          method: s.data.method,
          carrier: s.data.carrier || null,
          contact: s.data.contact || null,
          tracking: s.data.eta || null,
          shippedAt: now,
        },
      });
    if (to === "CANCELLED")
      for (const it of order.items)
        if (it.productId)
          await tx.product.updateMany({
            where: { id: it.productId, trackStock: true },
            data: { stock: { increment: it.quantity } },
          });
  });
  if (to === "PAID" || to === "SHIPPED" || to === "DELIVERED" || to === "CANCELLED")
    await quiet(
      emailBuyerUpdate(
        {
          ...order,
          store: {
            name: store.name,
            country: store.country,
            whatsapp: store.whatsapp,
            supportEmail: store.supportEmail,
          },
        },
        to,
        to === "SHIPPED" && s?.success ? { line: shipLine(s.data) } : null,
      ),
    );
  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard");
  return { ok: true };
}

async function sellerOrder(orderId: string) {
  const user = await requireUser("/dashboard/orders");
  const store = await getPrimaryStore(user.id);
  if (!store) return null;
  return getDb().order.findFirst({
    where: { id: orderId, storeId: store.id },
    select: { id: true, storeId: true },
  });
}

const Fee = z.object({
  fee: z.number().int().min(1, "Enter the delivery fee").max(100_000_000),
  courier: z.string().trim().min(2, "Add who will deliver it, so the buyer knows before paying").max(80),
  eta: z.string().trim().min(2, "Add the delivery time").max(40),
  note: z.string().trim().max(200).optional().default(""),
});

/** Seller sends the delivery fee (in major units, e.g. naira) for a "fee confirmed after order" order. */
export async function sendDeliveryFeeAction(
  orderId: string,
  input: { fee: number; courier: string; eta: string; note?: string },
): Promise<Result> {
  const o = await sellerOrder(orderId);
  if (!o) return { ok: false, error: "Order not found." };
  const store = await getDb().store.findUniqueOrThrow({
    where: { id: o.storeId },
    select: { country: true },
  });
  const { toMinor } = await import("@sabicart/core");
  const parsed = Fee.safeParse({ ...input, fee: toMinor(Number(input.fee) || 0, store.country as never) });
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the details." };
  const { sendDeliveryFee } = await import("@/server/delivery");
  const err = await sendDeliveryFee(o, parsed.data);
  if (err) return { ok: false, error: err };
  revalidatePath("/dashboard/orders");
  return { ok: true };
}

/** Seller checked their bank for a delivery-fee transfer. */
export async function deliveryTransferAction(orderId: string, received: boolean): Promise<Result> {
  const o = await sellerOrder(orderId);
  if (!o) return { ok: false, error: "Order not found." };
  const { sellerCheckedDeliveryTransfer } = await import("@/server/delivery");
  const err = await sellerCheckedDeliveryTransfer(o, received);
  if (err) return { ok: false, error: err };
  revalidatePath("/dashboard/orders");
  return { ok: true };
}

/** Seller says they've sent the buyer's refund (orders paid by direct transfer). */
export async function sellerRefundedAction(orderId: string): Promise<Result> {
  const o = await sellerOrder(orderId);
  if (!o) return { ok: false, error: "Order not found." };
  const { sellerRefunded } = await import("@/server/delivery");
  const err = await sellerRefunded(o);
  if (err) return { ok: false, error: err };
  revalidatePath("/dashboard/orders");
  return { ok: true };
}
