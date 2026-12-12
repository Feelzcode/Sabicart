import "server-only";
import { createHmac } from "node:crypto";
import { type CountryCode, type PlanId, platformFee } from "@sabicart/core";
import { env } from "@/env";
import { decrypt, randomToken, safeEqual } from "@/server/crypto";
import { getDb } from "@/server/db";
import { appUrl, quiet } from "@/server/orders/core";
import { emailBuyerUpdate, emailSellerNewOrder, type MailOrder } from "@/server/orders/emails";
import { type PaystackTxn, paystackEnabled, paystackPost, verifyTransaction } from "@/server/paystack";

/** Online payments hold stock for this long. */
export const ONLINE_HOLD_MINUTES = 30;

type Settings = NonNullable<Awaited<ReturnType<typeof settingsFor>>>;
const settingsFor = (storeId: string) => getDb().paymentSettings.findUnique({ where: { storeId } });

export async function planOfOwner(ownerId: string): Promise<PlanId> {
  const { planFor } = await import("@/server/plan");
  return planFor(ownerId);
}

/** Which ways to pay a store offers right now, and which comes first. */
export function channels(ps: Settings | null, plan: PlanId) {
  const bank = (ps?.manualBank as { accountNumber?: string } | null) ?? null;
  const online =
    Boolean(ps?.onlineEnabled) &&
    ((ps?.mode === "SABI_PAY" && paystackEnabled() && Boolean(ps.bankCode && ps.accountNumber)) ||
      (ps?.mode === "OWN_PAYSTACK" && plan === "PRO" && Boolean(ps.paystackSecretEnc)));
  const transfer = Boolean(ps?.transferEnabled);
  const transferBank = transfer && Boolean(bank?.accountNumber);
  return {
    online,
    transfer,
    transferBank,
    first: (ps?.showFirst === "TRANSFER" ? "TRANSFER" : "ONLINE") as "ONLINE" | "TRANSFER",
  };
}

const secretFor = (ps: Settings) =>
  ps.mode === "OWN_PAYSTACK" && ps.paystackSecretEnc
    ? decrypt(ps.paystackSecretEnc)
    : env().PAYSTACK_SECRET_KEY;

/** Creates the seller's Paystack subaccount the first time KobaCart Pay is used, so payouts go to their bank. */
export async function ensureSubaccount(ps: Settings, store: { name: string; supportEmail: string | null }) {
  if (ps.mode !== "SABI_PAY" || ps.subaccountCode) return ps.subaccountCode;
  if (!ps.bankCode || !ps.accountNumber) throw new Error("Add your payout bank account in Payments first");
  const sub = await paystackPost<{ subaccount_code: string }>("/subaccount", {
    business_name: store.name.slice(0, 100),
    settlement_bank: ps.bankCode,
    account_number: ps.accountNumber,
    percentage_charge: 0,
    primary_contact_email: store.supportEmail ?? undefined,
  });
  await getDb().paymentSettings.update({
    where: { id: ps.id },
    data: { subaccountCode: sub.subaccount_code },
  });
  return sub.subaccount_code;
}

/** Starts a Paystack payment for an order and returns the page to send the buyer to. */
export async function startOnlinePayment(orderId: string, returnUrl: string) {
  const db = getDb();
  const order = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { customer: true, store: true },
  });
  const ps = await settingsFor(order.storeId);
  if (!ps) throw new Error("Online payment isn't set up");
  const plan = await planOfOwner(order.store.ownerId);
  const fee = platformFee(plan, ps.mode, {
    subtotal: order.subtotal,
    discount: order.discount,
    deliveryFee: order.deliveryFee,
    total: order.total,
    freeDeliveryApplied: false,
  });
  const reference = `SC_${order.reference}_${randomToken(6).replace(/[^A-Za-z0-9]/g, "")}`;
  const body: Record<string, unknown> = {
    email: order.customer.email,
    amount: order.total,
    currency: order.currency,
    reference,
    callback_url: returnUrl,
    metadata: {
      order_id: order.id,
      order_reference: order.reference,
      store: order.store.slug,
      // "Cancel payment" on Paystack's page brings the buyer back here too.
      cancel_action: `${returnUrl}${returnUrl.includes("?") ? "&" : "?"}c=1`,
    },
  };
  if (ps.mode === "SABI_PAY") {
    body.subaccount = await ensureSubaccount(ps, order.store);
    body.transaction_charge = fee; // KobaCart's share, in kobo
    body.bearer = "subaccount"; // the seller pays Paystack's fee, never the buyer
  }
  const init = await paystackPost<{ authorization_url: string }>(
    "/transaction/initialize",
    body,
    secretFor(ps),
  );
  await db.payment.create({
    data: {
      storeId: order.storeId,
      orderId: order.id,
      mode: ps.mode,
      reference,
      amount: order.total,
      currency: order.currency,
      platformFee: ps.mode === "SABI_PAY" ? fee : 0,
    },
  });
  return init.authorization_url;
}

const mailOrderOf = async (
  orderId: string,
): Promise<{ mail: MailOrder; ownerEmail: string; supportEmail: string | null }> => {
  const o = await getDb().order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true, customer: true, store: { include: { owner: { select: { email: true } } } } },
  });
  return {
    mail: {
      ...o,
      store: {
        name: o.store.name,
        country: o.store.country,
        whatsapp: o.store.whatsapp,
        supportEmail: o.store.supportEmail,
      },
    },
    ownerEmail: o.store.owner.email,
    supportEmail: o.store.supportEmail,
  };
};

/**
 * Checks a payment with Paystack and, only if Paystack says it succeeded for the right amount and currency,
 * marks the order paid. Safe to call many times (webhook, buyer return, expiry sweep): it acts once.
 */
/** "cancelled" means the buyer left Paystack's page without paying (Paystack calls it abandoned). */
export async function confirmPayment(
  reference: string,
): Promise<"paid" | "pending" | "failed" | "cancelled" | "unknown"> {
  const db = getDb();
  const pay = await db.payment.findUnique({ where: { reference } });
  if (!pay?.orderId) return "unknown";
  if (pay.status === "SUCCESS" || pay.status === "REVERSED") return "paid";
  const ps = await settingsFor(pay.storeId);
  if (!ps) return "unknown";
  let t: PaystackTxn;
  try {
    t = await verifyTransaction(reference, secretFor(ps));
  } catch {
    return "pending";
  }
  if (t.status !== "success")
    return t.status === "failed" ? "failed" : t.status === "abandoned" ? "cancelled" : "pending";
  if (t.amount !== pay.amount || t.currency.toUpperCase() !== pay.currency.toUpperCase()) {
    console.error("[paystack] amount or currency mismatch", reference, t.amount, t.currency);
    return "failed";
  }
  // Claim the payment exactly once.
  const claimed = await db.payment.updateMany({
    where: { id: pay.id, status: { not: "SUCCESS" } },
    data: {
      status: "SUCCESS",
      channel: t.channel ?? null,
      providerFee: t.fees ?? null,
      paidAt: t.paid_at ? new Date(t.paid_at) : new Date(),
      raw: t as object,
    },
  });
  if (!claimed.count) return "paid";

  if (pay.purpose === "DELIVERY") {
    const { markDeliveryPaid, refundStrayDelivery } = await import("@/server/delivery");
    // Paid after the order was cancelled (or twice): send that money back.
    if (!(await markDeliveryPaid(pay.orderId, pay.amount)))
      await refundStrayDelivery(pay.reference, pay.storeId);
    return "paid";
  }

  const order = await db.order.findUniqueOrThrow({ where: { id: pay.orderId }, include: { items: true } });
  const now = new Date();
  let late = false;
  await db.$transaction(async (tx) => {
    if (order.status === "CANCELLED") {
      // Paid after the hold ended: take the stock again if it's still there.
      for (const it of order.items) {
        if (!it.productId) continue;
        const ok = await tx.product.count({
          where: { id: it.productId, OR: [{ trackStock: false }, { stock: { gte: it.quantity } }] },
        });
        if (!ok) late = true;
      }
      if (!late)
        for (const it of order.items)
          if (it.productId)
            await tx.product.updateMany({
              where: { id: it.productId, trackStock: true },
              data: { stock: { decrement: it.quantity } },
            });
    }
    if (order.status === "AWAITING_PAYMENT" || order.status === "CANCELLED")
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: "PAID",
          paidAt: now,
          cancelledAt: null,
          holdExpiresAt: null,
          ...(late
            ? {
                note: `⚠️ Paid after the 30-minute hold ended and some items had sold out. Restock or refund the buyer.${order.note ? `\n\n${order.note}` : ""}`,
              }
            : {}),
        },
      });
  });
  const { mail, ownerEmail, supportEmail } = await mailOrderOf(order.id);
  const dash = `${appUrl()}/dashboard/orders`;
  await Promise.all([
    quiet(emailBuyerUpdate(mail, "PAID")),
    ...[...new Set([ownerEmail, supportEmail].filter(Boolean) as string[])].map((to) =>
      quiet(emailSellerNewOrder(to, mail, dash)),
    ),
  ]);
  return "paid";
}

/** Online orders that weren't paid within the hold are cancelled and their stock returned. */
export async function expireOnlineHolds(storeId?: string) {
  const db = getDb();
  const due = await db.order.findMany({
    where: {
      status: "AWAITING_PAYMENT",
      paymentMethod: "PAYSTACK",
      holdExpiresAt: { lt: new Date() },
      ...(storeId ? { storeId } : {}),
    },
    include: {
      items: true,
      payments: { where: { purpose: "ORDER" }, orderBy: { createdAt: "desc" }, take: 1 },
    },
    take: 50,
  });
  for (const o of due) {
    const ref = o.payments[0]?.reference;
    if (ref && (await confirmPayment(ref)) === "paid") continue;
    const r = await db.order.updateMany({
      where: { id: o.id, status: "AWAITING_PAYMENT" },
      data: { status: "CANCELLED", cancelledAt: new Date(), holdExpiresAt: null },
    });
    if (!r.count) continue;
    for (const it of o.items)
      if (it.productId)
        await db.product.updateMany({
          where: { id: it.productId, trackStock: true },
          data: { stock: { increment: it.quantity } },
        });
    if (ref)
      await db.payment.updateMany({
        where: { reference: ref, status: "PENDING" },
        data: { status: "FAILED" },
      });
  }
}

/**
 * Bank-transfer orders the buyer hasn't paid (no "I've paid") within the hold are cancelled,
 * the stock goes back, and both sides get an email. Orders where the buyer says they paid
 * stay open for the seller to check.
 */
export async function expireTransferHolds(storeId?: string) {
  const db = getDb();
  const due = await db.order.findMany({
    where: {
      status: "AWAITING_PAYMENT",
      paymentMethod: "BANK_TRANSFER",
      holdExpiresAt: { lt: new Date() },
      receipts: { none: {} },
      ...(storeId ? { storeId } : {}),
    },
    include: { items: true },
    take: 50,
  });
  for (const o of due) {
    const r = await db.order.updateMany({
      where: { id: o.id, status: "AWAITING_PAYMENT" },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        holdExpiresAt: null,
        note: `Cancelled automatically: payment not received within 24 hours.${o.note ? `\n\n${o.note}` : ""}`,
      },
    });
    if (!r.count) continue;
    for (const it of o.items)
      if (it.productId)
        await db.product.updateMany({
          where: { id: it.productId, trackStock: true },
          data: { stock: { increment: it.quantity } },
        });
    const { mail, ownerEmail, supportEmail } = await mailOrderOf(o.id);
    const { emailBuyerUpdate: eb, emailSellerAutoCancelled } = await import("@/server/orders/emails");
    await Promise.all([
      quiet(eb(mail, "EXPIRED")),
      ...[...new Set([ownerEmail, supportEmail].filter(Boolean) as string[])].map((to) =>
        quiet(emailSellerAutoCancelled(to, mail)),
      ),
    ]);
  }
}

/** Runs both expiry sweeps; cheap to call on page loads and from the daily cron. */
export async function expireHolds(storeId?: string) {
  await expireOnlineHolds(storeId).catch((e) => console.error("[expire online]", e));
  await expireTransferHolds(storeId).catch((e) => console.error("[expire transfer]", e));
  const { expireDeliveryFees } = await import("@/server/delivery");
  await expireDeliveryFees(storeId).catch((e) => console.error("[expire delivery]", e));
}

/** Paystack signs every webhook with the secret key of the account it came from. */
export function validSignature(raw: string, signature: string | null, secret: string | undefined) {
  if (!signature || !secret) return false;
  return safeEqual(createHmac("sha512", secret).update(raw).digest("hex"), signature);
}

export type { CountryCode };
export { secretFor, settingsFor };
