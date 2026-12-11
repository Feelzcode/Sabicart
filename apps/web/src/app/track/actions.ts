"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/server/db";
import { orderToken, quiet } from "@/server/orders/core";
import { emailSellerReceived, type MailOrder } from "@/server/orders/emails";
import { canView, findByReference, phoneMatches, trackedOrder } from "@/server/orders/track";
import { isOurImage, storageReady, uploadTicket } from "@/server/storage";

const mailOf = (o: NonNullable<Awaited<ReturnType<typeof trackedOrder>>>): MailOrder => ({
  ...o,
  store: {
    name: o.store.name,
    country: o.store.country,
    whatsapp: o.store.whatsapp,
    supportEmail: o.store.supportEmail,
  },
});

async function sellerEmails(storeId: string, support: string | null) {
  const s = await getDb().store.findUnique({
    where: { id: storeId },
    select: { owner: { select: { email: true } } },
  });
  return [...new Set([s?.owner.email, support].filter(Boolean) as string[])];
}

/** "Find my order": order number + last 4 digits of the phone used at checkout. */
export async function findOrder(_: unknown, f: FormData): Promise<{ error: string } | undefined> {
  const ref = String(f.get("ref") ?? "").trim();
  const last4 = String(f.get("last4") ?? "").replace(/\D/g, "");
  if (!ref) return { error: "Add your order number, e.g. KF-1001" };
  if (last4.length !== 4) return { error: "Add the last 4 digits of your phone number" };
  const hit = await findByReference(ref, last4);
  if (!hit) return { error: "We couldn't find that order. Check the order number and phone." };
  redirect(`/track/${hit.id}?k=${hit.token}`);
}

/** Unlock one order with the last 4 digits of the phone. */
export async function unlockOrder(_: unknown, f: FormData): Promise<{ error: string } | undefined> {
  const id = String(f.get("id") ?? "");
  const last4 = String(f.get("last4") ?? "").replace(/\D/g, "");
  const o = await trackedOrder(id);
  if (!o || !phoneMatches(o, last4))
    return { error: "That doesn't match. Check the phone number you used at checkout." };
  redirect(`/track/${o.id}?k=${orderToken(o.id)}`);
}

/** The buyer confirms the order arrived. */
export async function confirmReceived(id: string, k: string): Promise<{ ok: boolean; error?: string }> {
  const o = await trackedOrder(id);
  if (!o || !canView(o, k, undefined)) return { ok: false, error: "Order not found" };
  if (o.status !== "SHIPPED") return { ok: true };
  await getDb().order.updateMany({
    where: { id: o.id, status: "SHIPPED" },
    data: { status: "DELIVERED", deliveredAt: new Date() },
  });
  const to = await sellerEmails(o.store.id, o.store.supportEmail);
  await Promise.all(to.map((t) => quiet(emailSellerReceived(t, mailOf(o)))));
  return { ok: true };
}

/** The buyer reports a problem: it opens a case the seller answers first. */
export async function reportProblem(
  id: string,
  k: string,
  reason: string,
  details: string,
  photos: string[] = [],
): Promise<{ ok: boolean; error?: string; url?: string }> {
  const o = await trackedOrder(id);
  if (!o || !canView(o, k, undefined)) return { ok: false, error: "Order not found" };
  const { REASONS, openCase } = await import("@/server/cases");
  if (!(REASONS as readonly string[]).includes(reason)) return { ok: false, error: "Pick what went wrong" };
  if (photos.some((u) => !isOurImage(u)))
    return { ok: false, error: "A photo didn't upload. Please try again." };
  const r = await openCase(o.id, reason, details.trim().slice(0, 1000), photos.slice(0, 3));
  if ("error" in r) return { ok: false, error: r.error };
  await getDb().auditLog.create({
    data: { storeId: o.store.id, action: "order.problem_reported", target: o.reference, meta: { reason } },
  });
  return { ok: true, url: `/report/${o.id}?k=${orderToken(o.id)}` };
}

/** Signed upload for report and review photos. */
export async function buyerPhotoUpload(id: string, k: string) {
  const o = await trackedOrder(id);
  if (!o || !canView(o, k, undefined) || !storageReady()) return { ticket: null };
  return { ticket: uploadTicket(`sabicart/cases/${o.store.id}`) };
}
