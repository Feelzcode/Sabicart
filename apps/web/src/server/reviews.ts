import "server-only";
import { getDb } from "@/server/db";
import { layout, sendEmail } from "@/server/email";
import { appUrl, quiet } from "@/server/orders/core";
import { audit, needsModeration } from "@/server/trust";

/**
 * Verified reviews: only a buyer whose order was delivered can review it, once.
 * Sellers can reply or report a review; only KobaCart can hide one, always with a reason.
 */
export async function leaveReview(
  orderId: string,
  v: { rating: number; sellerRating: number; deliveryRating: number; body: string; photoUrl: string | null },
) {
  const db = getDb();
  const o = await db.order.findUnique({
    where: { id: orderId },
    include: { review: true, customer: true, items: { take: 1 }, store: { include: { owner: true } } },
  });
  if (!o) return "Order not found.";
  if (o.status !== "DELIVERED") return "You can review once your order has been delivered.";
  if (o.review) return "You've already reviewed this order.";
  const ok = (n: number) => Number.isInteger(n) && n >= 1 && n <= 5;
  if (![v.rating, v.sellerRating, v.deliveryRating].every(ok)) return "Pick a star rating for each.";
  const body = v.body.trim().slice(0, 800);
  const held = needsModeration(body);
  const first = o.customer.name.trim().split(/\s+/);
  await db.review.create({
    data: {
      storeId: o.storeId,
      orderId: o.id,
      rating: v.rating,
      sellerRating: v.sellerRating,
      deliveryRating: v.deliveryRating,
      body: body || null,
      photoUrl: v.photoUrl,
      buyerName: `${first[0]}${first[1] ? ` ${first[1][0]}.` : ""}`,
      productName: o.items[0]?.name ?? null,
      status: held ? "PENDING" : "VISIBLE",
      flag: held ? "AUTO" : null,
      flagReason: held ? "Language filter" : null,
    },
  });
  if (!held)
    await quiet(
      sendEmail({
        to: o.store.owner.email,
        subject: `New ${v.rating}★ review on ${o.reference}`,
        text: `${o.customer.name} left a ${v.rating}-star review. Reply to it: ${appUrl()}/dashboard/reviews`,
        html: layout(
          `New ${v.rating}★ review`,
          `<p>${o.customer.name.replace(/</g, "&lt;")} left a ${v.rating}-star review on ${o.reference}.</p><p><a href="${appUrl()}/dashboard/reviews">Read and reply</a></p>`,
        ),
      }),
    );
  return null;
}

export async function replyToReview(id: string, storeId: string, reply: string) {
  const text = reply.trim().slice(0, 600);
  const r = await getDb().review.updateMany({
    where: { id, storeId },
    data: { reply: text || null, repliedAt: text ? new Date() : null },
  });
  return r.count ? null : "Review not found.";
}

export async function reportReview(id: string, storeId: string, reason: string) {
  if (reason.trim().length < 5) return "Say why this review breaks the rules.";
  const r = await getDb().review.updateMany({
    where: { id, storeId, flag: null },
    data: { flag: "SELLER", flagReason: reason.trim().slice(0, 300) },
  });
  if (r.count) await audit("review.reported", id, { storeId, reason });
  return r.count ? null : "This review has already been reported.";
}

/** KobaCart's moderation: keep, hide (with a reason) or show again. */
export async function moderate(
  id: string,
  adminId: string,
  action: "KEEP" | "HIDE" | "SHOW",
  reason: string,
) {
  const db = getDb();
  const rv = await db.review.findUnique({ where: { id } });
  if (!rv) return "Review not found.";
  if (action === "HIDE" && reason.trim().length < 5) return "Give the reason for hiding it.";
  await db.review.update({
    where: { id },
    data:
      action === "HIDE"
        ? { status: "HIDDEN", hiddenReason: reason.trim().slice(0, 300), flag: null }
        : { status: "VISIBLE", hiddenReason: null, flag: null, flagReason: null },
  });
  await audit(`review.${action.toLowerCase()}`, id, {
    storeId: rv.storeId,
    userId: adminId,
    reason: reason.trim() || undefined,
  });
  return null;
}
