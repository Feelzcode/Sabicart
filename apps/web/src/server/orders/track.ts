import "server-only";
import { getDb } from "@/server/db";
import { appUrl, checkOrderToken, orderToken } from "./core";

/** The buyer's tracking link, sent in every email and shown after checkout. */
export const trackUrl = (orderId: string) => `${appUrl()}/track/${orderId}?k=${orderToken(orderId)}`;

export async function trackedOrder(orderId: string) {
  return getDb().order.findUnique({
    where: { id: orderId },
    include: {
      items: true,
      customer: true,
      shipment: true,
      case: { select: { id: true, stage: true } },
      review: { select: { id: true } },
      payments: { where: { status: "SUCCESS" }, take: 1 },
      store: {
        select: {
          id: true,
          name: true,
          slug: true,
          logoUrl: true,
          whatsapp: true,
          supportEmail: true,
          address: true,
          country: true,
          products: {
            where: { status: "ACTIVE", images: { some: {} } },
            orderBy: { position: "asc" },
            take: 4,
            select: {
              id: true,
              name: true,
              slug: true,
              price: true,
              images: { take: 1, orderBy: { position: "asc" }, select: { url: true } },
            },
          },
        },
      },
    },
  });
}

export type Tracked = NonNullable<Awaited<ReturnType<typeof trackedOrder>>>;

/** Last 4 digits of the checkout phone unlock an order when the buyer has no link. */
export function phoneMatches(o: Tracked, last4: string) {
  return /^\d{4}$/.test(last4) && o.customer.phone.replace(/\D/g, "").endsWith(last4);
}

export function canView(o: Tracked, k: string | undefined, unlocked: string | undefined) {
  return Boolean((k && checkOrderToken(o.id, k)) || (unlocked && checkOrderToken(o.id, unlocked)));
}

/** Finds an order from its number and the last 4 digits of the phone used. */
export async function findByReference(reference: string, last4: string) {
  if (!/^\d{4}$/.test(last4)) return null;
  const list = await getDb().order.findMany({
    where: { reference: reference.trim().toUpperCase() },
    include: { customer: { select: { phone: true } } },
    take: 20,
  });
  const hit = list.find((o) => o.customer.phone.replace(/\D/g, "").endsWith(last4));
  return hit ? { id: hit.id, token: orderToken(hit.id) } : null;
}
