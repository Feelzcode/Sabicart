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
