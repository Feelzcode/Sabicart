"use server";

import { checkOrderToken } from "@/server/orders/core";
import { leaveReview } from "@/server/reviews";
import { isOurImage } from "@/server/storage";

export async function sendReview(
  orderId: string,
  k: string,
  v: { rating: number; sellerRating: number; deliveryRating: number; body: string; photoUrl: string | null },
): Promise<{ ok: boolean; error?: string }> {
  if (!checkOrderToken(orderId, k)) return { ok: false, error: "Order not found." };
  if (v.photoUrl && !isOurImage(v.photoUrl))
    return { ok: false, error: "The photo didn't upload. Please try again." };
  const e = await leaveReview(orderId, { ...v, body: String(v.body ?? "") });
  return e ? { ok: false, error: e } : { ok: true };
}
