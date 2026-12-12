import "server-only";
import {
  type CountryCode,
  computeTotals,
  configureLine,
  formatMoney,
  holdExpiry,
  lineDetail,
  orderReference,
  priceFloor,
  readExtras,
  readQuestions,
  todayIn,
  toE164,
  toMajor,
} from "@sabicart/core";
import { z } from "zod";
import { hmac, safeEqual } from "@/server/crypto";
import { getDb } from "@/server/db";
import { emailBuyerOrderPlaced, emailSellerNewOrder, type MailOrder } from "./emails";

export const orderToken = (orderId: string) => hmac(`order:${orderId}`).slice(0, 32);
export const checkOrderToken = (orderId: string, token: string) =>
  typeof token === "string" && token.length === 32 && safeEqual(orderToken(orderId), token);

/** Runs an email without letting a mail problem break the order. */
export async function quiet(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    console.error("[order email]", e);
  }
}

export const appUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const CheckoutInput = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(120),
        q: z.number().int().min(1).max(99),
        o: z.string().max(200).optional().default(""),
        /** Names of the extras the buyer ticked. */
        ex: z.array(z.string().max(80)).max(6).optional().default([]),
        /** Answers to the product's questions, in order. */
        a: z.array(z.string().max(600)).max(4).optional().default([]),
      }),
    )
    .min(1)
    .max(40),
  zone: z.number().int().min(0).nullable(),
  name: z.string().trim().min(2, "Please add your name").max(80),
  phone: z.string().trim().min(7, "Please add a phone number").max(20),
  email: z
    .string({ error: "Please add your email for your receipt" })
    .trim()
    .min(1, "Please add your email for your receipt")
    .max(120)
    .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "That email doesn't look right"),
  address: z.string().trim().max(300).optional().default(""),
  note: z.string().trim().max(500).optional().default(""),
  pay: z.enum(["ONLINE", "TRANSFER"]).optional(),
});
export type CheckoutInput = z.infer<typeof CheckoutInput>;

export class OrderError extends Error {}

/** Removes price text a template may add to a choice, e.g. "XL (+₦2,000)" or "XL +GH₵20". */
export const stripPrices = (raw: string) =>
  raw.replace(/(^|\s)\(?\s*\+\s*[^\d\s()/·,+]{1,4}\s?\d[\d,.]*\s*\)?/g, "$1");

/** Splits "S / Regular" or "Rust · Large" into the product's own option groups. */
function parseOptions(groups: { name: string; values: { value: string }[] }[], raw: string) {
  if (!groups.length) return {};
  const tokens = stripPrices(raw)
    .split(/\s*(?:\/|·|,)\s*/)
    .map((t) => t.trim())
    .filter(Boolean);
  const out: Record<string, string> = {};
  for (const g of groups) {
    const hit = tokens.find((t) => g.values.some((v) => v.value.toLowerCase() === t.toLowerCase()));
    if (!hit) return null;
    out[g.name] = g.values.find((v) => v.value.toLowerCase() === hit.toLowerCase())?.value ?? hit;
  }
  return out;
}

export async function createOrder(slug: string, input: CheckoutInput, returnBase: string) {
  const db = getDb();
  const store = await db.store.findFirst({
    where: { slug, status: "ACTIVE" },
    include: {
      zones: { where: { active: true }, orderBy: { position: "asc" } },
      paymentSetting: true,
      owner: { select: { id: true, email: true } },
    },
  });
  if (!store) throw new OrderError("This store isn't taking orders right now.");
  const country = store.country as CountryCode;
  const { channels, expireHolds, planOfOwner, ONLINE_HOLD_MINUTES, startOnlinePayment } = await import(
    "@/server/payments"
  );
  await expireHolds(store.id);
  const ch = channels(store.paymentSetting, await planOfOwner(store.ownerId));

  const products = await db.product.findMany({
    where: { storeId: store.id, slug: { in: input.items.map((i) => i.id) }, status: "ACTIVE" },
    include: {
      images: { orderBy: { position: "asc" }, take: 1 },
      optionGroups: { orderBy: { position: "asc" }, include: { values: true } },
    },
  });
  const { getPriceFloors } = await import("@/server/settings");
  const floor = priceFloor(store.currency, await getPriceFloors());
  const today = todayIn(store.timezone);
  // Every price comes from the product as stored now. The browser's own total is never used.
  const lines = input.items.map((i) => {
    const p = products.find((x) => x.slug === i.id);
    if (!p) throw new OrderError("Something in your bag is no longer available. Please refresh the page.");
    const options = parseOptions(p.optionGroups, i.o);
    if (options === null) throw new OrderError(`Please choose the options for ${p.name}.`);
    const r = configureLine({
      productName: p.name,
      base: p.price,
      groups: p.optionGroups.map((g) => ({
        name: g.name,
        values: g.values.map((v) => ({ value: v.value, add: v.priceDelta })),
      })),
      chosen: options,
      extras: readExtras(p.extras),
      questions: readQuestions(p.questions),
      pickedExtras: i.ex,
      answers: i.a,
      today,
      floor,
    });
    if (!r.ok) throw new OrderError(r.error);
    return { p, q: i.q, options, cfg: r.line };
  });
  // Same product with different options counts towards the same stock.
  const need = new Map<string, number>();
  for (const l of lines) need.set(l.p.id, (need.get(l.p.id) ?? 0) + l.q);
  for (const [id, q] of need) {
    const p = products.find((x) => x.id === id);
    if (p?.trackStock && p.stock < q)
      throw new OrderError(p.stock > 0 ? `Only ${p.stock} ${p.name} left.` : `${p.name} is sold out.`);
  }

  const zones = store.zones;
  const zone = zones.length ? zones[input.zone ?? 0] : null;
  if (zones.length && !zone) throw new OrderError("Please choose a delivery option.");
  const dm = zone ? (zone.isPickup ? "PICKUP" : zone.method) : "FIXED";
  if (zone && dm !== "PICKUP" && !input.address) throw new OrderError("Please add your delivery address.");
  const { rangeText } = await import("@/server/delivery");

  // Only a fixed fee is paid at checkout. "Fee confirmed after order" is paid later with a link;
  // "buyer pays the rider" never goes through KobaCart.
  const totals = computeTotals({
    lines: lines.map((l) => ({ unitPrice: l.cfg.unit, quantity: l.q })),
    zone: zone ? { fee: dm === "FIXED" ? zone.fee : 0 } : null,
    freeDeliveryMin: store.freeDeliveryMin,
  });
  const ps = store.paymentSetting;
  const bank = ch.transferBank
    ? ((ps?.manualBank as { bankName: string; accountNumber: string; accountName: string } | null) ?? null)
    : null;
  const want = input.pay ?? (ch.online && (ch.first === "ONLINE" || !ch.transfer) ? "ONLINE" : "TRANSFER");
  if (want === "ONLINE" && !ch.online)
    throw new OrderError("Online payment isn't available for this store. Please choose another way to pay.");
  const method = want === "ONLINE" ? "PAYSTACK" : bank?.accountNumber ? "BANK_TRANSFER" : "WHATSAPP";
  const phone = toE164(country, input.phone);
  const now = new Date();

  const order = await db.$transaction(async (tx) => {
    for (const [id, q] of need) {
      const p = products.find((x) => x.id === id);
      if (!p?.trackStock) continue;
      const r = await tx.product.updateMany({
        where: { id, stock: { gte: q } },
        data: { stock: { decrement: q } },
      });
      if (!r.count) throw new OrderError(`${p.name} just sold out. Please refresh the page.`);
    }
    const s = await tx.store.update({
      where: { id: store.id },
      data: { nextOrderNumber: { increment: 1 } },
      select: { nextOrderNumber: true },
    });
    const number = s.nextOrderNumber - 1;
    const customer = await tx.customer.upsert({
      where: { storeId_phone: { storeId: store.id, phone } },
      create: { storeId: store.id, name: input.name, phone, email: input.email },
      update: { name: input.name, email: input.email },
    });
    return tx.order.create({
      data: {
        storeId: store.id,
        number,
        reference: orderReference(store.orderPrefix, number),
        customerId: customer.id,
        paymentMethod: method,
        currency: store.currency,
        subtotal: totals.subtotal,
        deliveryFee: totals.deliveryFee,
        discount: totals.discount,
        total: totals.total,
        deliveryZoneId: zone?.id ?? null,
        deliveryZoneName: zone ? (dm === "PICKUP" ? "Pickup" : zone.name) : "Delivery to be arranged",
        deliveryMethod: dm,
        deliveryRange:
          zone && (dm === "QUOTE" || dm === "RIDER") ? rangeText(zone.feeLow, zone.feeHigh, country) : null,
        deliveryStatus: dm === "QUOTE" ? "NEEDED" : null,
        address: dm === "PICKUP" ? null : input.address || null,
        note: input.note || null,
        holdExpiresAt:
          method === "PAYSTACK"
            ? new Date(now.getTime() + ONLINE_HOLD_MINUTES * 60_000)
            : method === "BANK_TRANSFER"
              ? holdExpiry(now)
              : null,
        items: {
          create: lines.map((l) => ({
            productId: l.p.id,
            name: l.p.name,
            options: l.options,
            imageUrl: l.p.images[0]?.url ?? null,
            unitPrice: l.cfg.unit,
            quantity: l.q,
            config: JSON.parse(
              JSON.stringify({
                v: 1,
                base: l.cfg.base,
                choices: l.cfg.choices,
                extras: l.cfg.extras,
                answers: l.cfg.answers,
              }),
            ),
          })),
        },
      },
      include: { items: true, customer: true },
    });
  });

  // Order lines as text for the buyer's WhatsApp message, from the saved snapshot.
  const money = (n: number) => formatMoney(n, country);
  const summary = order.items
    .map((it) => {
      const d = lineDetail(it.options, it.config, money);
      return [
        `${it.quantity} × ${it.name}${d.picks ? ` (${d.picks})` : ""}`,
        ...d.answers.map((a) => `${a.label}: ${a.answer}`),
      ].join("\n");
    })
    .join("\n");

  if (method === "PAYSTACK") {
    const token = orderToken(order.id);
    try {
      const payUrl = await startOnlinePayment(
        order.id,
        `${returnBase}?paid=${encodeURIComponent(order.reference)}&t=${token}`,
      );
      return {
        reference: order.reference,
        token,
        total: toMajor(totals.total, country),
        method,
        payUrl,
        summary,
        track: `${appUrl()}/track/${order.id}?k=${token}`,
      };
    } catch (e) {
      console.error("[paystack init]", e);
      await db.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: order.id },
          data: { status: "CANCELLED", cancelledAt: new Date(), holdExpiresAt: null },
        });
        for (const [id, q] of need)
          await tx.product.updateMany({ where: { id, trackStock: true }, data: { stock: { increment: q } } });
      });
      throw new OrderError(
        ch.transfer
          ? "Online payment isn't working right now. Please try again, or pay by bank transfer."
          : "Online payment isn't working right now. Please try again in a few minutes.",
      );
    }
  }

  const mail: MailOrder = {
    ...order,
    customer: order.customer,
    store: {
      name: store.name,
      country: store.country,
      whatsapp: store.whatsapp,
      supportEmail: store.supportEmail,
    },
  };
  const dash = `${appUrl()}/dashboard/orders`;
  const pref = await db.notificationPref.findUnique({
    where: { userId_event: { userId: store.owner.id, event: "NEW_ORDER" } },
  });
  const sellerTo = [...new Set([store.owner.email, store.supportEmail].filter(Boolean) as string[])];
  await Promise.all([
    quiet(emailBuyerOrderPlaced(mail, method === "BANK_TRANSFER" ? bank : null)),
    ...(pref?.email === false ? [] : sellerTo.map((to) => quiet(emailSellerNewOrder(to, mail, dash)))),
  ]);

  return {
    reference: order.reference,
    token: orderToken(order.id),
    total: toMajor(totals.total, country),
    method,
    payUrl: null as string | null,
    summary,
    track: `${appUrl()}/track/${order.id}?k=${orderToken(order.id)}`,
  };
}
