import "server-only";
import { type CountryCode, formatMoney } from "@sabicart/core";
import type { Prisma } from "@sabicart/db";
import { getDb } from "@/server/db";
import { loadMailOrder, startRefund } from "@/server/delivery";
import { appUrl, orderToken, quiet } from "@/server/orders/core";
import { emailCaseUpdate } from "@/server/orders/emails";
import { audit, getRules, OPEN_STAGES, riskCheck, tellAdmins } from "@/server/trust";

/**
 * Buyer reports ("cases"). The seller gets the chance to fix it first; if they can't agree,
 * either side asks KobaCart to step in and an admin decides. KobaCart never promises to hold
 * seller money: refunds go through Paystack (online payments) or the seller (direct transfers).
 */
export const REASONS = [
  "Not received",
  "Damaged",
  "Wrong item, size or colour",
  "Missing items",
  "Other",
] as const;

export type Offer = {
  kind: "FULL" | "PARTIAL" | "REPLACEMENT";
  amount?: number;
  address?: string;
  courier?: string;
  eta?: string;
};
export type Evidence = {
  note: string;
  files: string[];
  rider?: string;
  phone?: string;
  from: "BUYER" | "SELLER";
};

export const caseLink = (orderId: string) => `${appUrl()}/report/${orderId}?k=${orderToken(orderId)}`;
const sellerLink = (orderId: string) => `${appUrl()}/dashboard/problems/${orderId}`;
const isOpen = (stage: string) => (OPEN_STAGES as readonly string[]).includes(stage);

async function notify(orderId: string, who: "buyer" | "seller" | "both", subject: string, lines: string[]) {
  const { o, mail, sellerTo } = await loadMailOrder(orderId);
  const jobs: Promise<unknown>[] = [];
  if ((who === "buyer" || who === "both") && o.customer.email)
    jobs.push(
      quiet(emailCaseUpdate(o.customer.email, mail, subject, lines, caseLink(o.id), "See your report")),
    );
  if (who === "seller" || who === "both")
    for (const to of sellerTo)
      jobs.push(quiet(emailCaseUpdate(to, mail, subject, lines, sellerLink(o.id), "Open the problem")));
  await Promise.all(jobs);
}

/** Can the buyer still report this order? Before delivery, or within the report window after it. */
export async function canReport(o: { status: string; deliveredAt: Date | null }) {
  if (["PAID", "PACKED", "SHIPPED"].includes(o.status)) return true;
  if (o.status !== "DELIVERED") return false;
  const { reportDays } = await getRules();
  return !o.deliveredAt || Date.now() - o.deliveredAt.getTime() <= reportDays * 86_400_000;
}

/** The buyer reports a problem. A second report on an open case becomes a message. */
export async function openCase(orderId: string, reason: string, details: string, photos: string[]) {
  const db = getDb();
  const o = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { case: true } });
  if (o.case) {
    if (!isOpen(o.case.stage)) return { error: "This report has already been resolved." };
    await db.caseMessage.create({
      data: { caseId: o.case.id, from: "BUYER", body: `${reason}${details ? `: ${details}` : ""}` },
    });
    return { id: o.case.id };
  }
  if (!(await canReport(o))) return { error: "The time to report a problem on this order has passed." };
  const c = await db.case.create({
    data: {
      storeId: o.storeId,
      orderId: o.id,
      reason,
      details: details || null,
      photos: photos.slice(0, 3),
      messages: details ? { create: { from: "BUYER", body: details } } : undefined,
    },
  });
  await notify(
    o.id,
    "seller",
    `Problem reported on ${o.reference}`,
    [
      `The buyer reported: <b>${reason}</b>.`,
      details ? `“${details.replace(/</g, "&lt;")}”` : "",
      "Reply to them and offer a fix. If you can't agree, either of you can ask KobaCart to step in.",
    ].filter(Boolean),
  );
  await notify(o.id, "buyer", `We've got your report on ${o.reference}`, [
    `We've told the seller. They get the chance to fix it first.`,
    "Follow your report and reply to them from your report page. If you can't agree, ask KobaCart to step in there.",
  ]);
  await riskCheck(o.storeId);
  return { id: c.id };
}

export async function addMessage(caseId: string, from: "BUYER" | "SELLER" | "KOBACART", body: string) {
  const db = getDb();
  const c = await db.case.findUniqueOrThrow({ where: { id: caseId } });
  if (!isOpen(c.stage)) return "This case is closed.";
  const text = body.trim().slice(0, 1000);
  if (!text) return "Write a message first.";
  await db.caseMessage.create({ data: { caseId, from, body: text } });
  await db.case.update({ where: { id: caseId }, data: { updatedAt: new Date() } });
  if (from !== "KOBACART")
    await notify(
      c.orderId,
      from === "BUYER" ? "seller" : "buyer",
      `New message about your ${from === "BUYER" ? "buyer's report" : "report"}`,
      [`“${text.replace(/</g, "&lt;")}”`],
    );
  else
    await notify(c.orderId, "both", "A message from KobaCart about a report", [
      `“${text.replace(/</g, "&lt;")}”`,
    ]);
  return null;
}

/** The seller offers a full or partial refund, or a replacement. */
export async function sellerOffer(caseId: string, storeId: string, offer: Offer) {
  const db = getDb();
  const c = await db.case.findFirst({
    where: { id: caseId, storeId },
    include: { order: true, store: true },
  });
  if (!c) return "Case not found.";
  if (!["OPEN", "OFFERED", "DECLINED"].includes(c.stage)) return "You can't change the offer now.";
  if (offer.kind === "PARTIAL" && (!offer.amount || offer.amount >= c.order.total))
    return "A partial refund must be less than the order total.";
  if (offer.kind === "REPLACEMENT" && (!offer.address || !offer.courier || !offer.eta))
    return "Add the delivery address, courier and expected date.";
  const m = (v: number) => formatMoney(v, c.store.country as CountryCode);
  const what =
    offer.kind === "REPLACEMENT"
      ? `a replacement with ${offer.courier}, expected ${offer.eta}`
      : offer.kind === "FULL"
        ? `a full refund of ${m(c.order.total)}`
        : `a partial refund of ${m(offer.amount ?? 0)}`;
  await db.case.update({
    where: { id: c.id },
    data: { stage: "OFFERED", offer: offer as Prisma.InputJsonValue },
  });
  await db.caseMessage.create({ data: { caseId: c.id, from: "SELLER", body: `Offered ${what}.` } });
  await notify(c.orderId, "buyer", `${c.order.reference}: the seller offered a fix`, [
    `The seller offered <b>${what}</b>.`,
    c.order.paymentMethod === "PAYSTACK" || offer.kind === "REPLACEMENT"
      ? "Accept or decline it on your report page."
      : "You paid them by direct transfer, so they send the refund from their bank. Accept or decline it on your report page.",
  ]);
  return null;
}

/** Runs a refund that was agreed (by the buyer accepting, or by KobaCart's decision). */
async function runRefund(orderId: string, amount: number, why: string) {
  await startRefund(orderId, why, amount);
}

/** The buyer accepts or declines the seller's offer. */
export async function buyerAnswer(caseId: string, orderId: string, accept: boolean) {
  const db = getDb();
  const c = await db.case.findFirst({ where: { id: caseId, orderId }, include: { order: true } });
  if (!c) return "There's no offer waiting.";
  if (c.stage !== "OFFERED" || !c.offer) return "There's no offer waiting.";
  if (!accept) {
    await db.case.update({ where: { id: c.id }, data: { stage: "DECLINED" } });
    await db.caseMessage.create({ data: { caseId: c.id, from: "BUYER", body: "Declined the offer." } });
    await notify(c.orderId, "seller", `${c.order.reference}: the buyer declined your offer`, [
      "Message them to find another fix, or ask KobaCart to step in.",
    ]);
    return null;
  }
  const offer = c.offer as Offer;
  const refund = offer.kind !== "REPLACEMENT";
  const amount = offer.kind === "FULL" ? c.order.total : (offer.amount ?? 0);
  const r = await db.case.updateMany({
    where: { id: c.id, stage: "OFFERED" },
    data: {
      stage: refund ? "REFUND" : "REPLACEMENT",
      closedAt: new Date(),
      outcome: refund
        ? `Refund agreed with the seller.`
        : `Replacement agreed: ${offer.courier}, expected ${offer.eta}.`,
    },
  });
  if (!r.count) return null;
  await db.caseMessage.create({ data: { caseId: c.id, from: "BUYER", body: "Accepted the offer." } });
  if (refund) await runRefund(c.orderId, amount, `Agreed refund on case ${c.id}`);
  await notify(c.orderId, "both", `${c.order.reference}: offer accepted`, [
    refund
      ? c.order.paymentMethod === "PAYSTACK"
        ? "The refund is processing through Paystack. We'll email the buyer when it's done."
        : "The buyer paid by direct transfer, so the seller sends the refund from their bank. The buyer confirms when it arrives."
      : `The seller sends the replacement with ${offer.courier}, expected ${offer.eta}.`,
  ]);
  return null;
}

/** Either side asks KobaCart to step in, with their side of the story and evidence. */
export async function escalate(caseId: string, ev: Evidence) {
  const db = getDb();
  const c = await db.case.findUniqueOrThrow({ where: { id: caseId }, include: { order: true, store: true } });
  if (!["OPEN", "OFFERED", "DECLINED"].includes(c.stage))
    return c.stage === "ESCALATED" ? "KobaCart is already reviewing this." : "This case is closed.";
  if (ev.note.trim().length < 10) return "Explain what happened in a sentence or two.";
  const prev = (c.evidence as Evidence[] | null) ?? [];
  await db.case.update({
    where: { id: c.id },
    data: {
      stage: "ESCALATED",
      evidence: [
        ...(Array.isArray(prev) ? prev : []),
        { ...ev, files: ev.files.slice(0, 5) },
      ] as Prisma.InputJsonValue,
    },
  });
  await db.caseMessage.create({
    data: { caseId: c.id, from: ev.from, body: `Asked KobaCart to step in: ${ev.note.trim().slice(0, 900)}` },
  });
  await audit("case.escalated", `${c.order.reference}`, { storeId: c.storeId, meta: { by: ev.from } });
  await notify(c.orderId, "both", `${c.order.reference}: KobaCart is reviewing the report`, [
    "A KobaCart reviewer will look at messages and evidence from both sides, then decide. We'll update you here and by email.",
  ]);
  await tellAdmins(
    `Case to decide: ${c.order.reference} (${c.store.name})`,
    `${c.reason}\nAsked by the ${ev.from.toLowerCase()}.\nOpen Admin → Trust & Safety → Cases.`,
  );
  return null;
}

/** KobaCart's decision. Only seller-fault refunds count against Trusted seller. */
export async function decide(
  caseId: string,
  adminId: string,
  d: { refund: boolean; amount?: number; sellerFault: boolean; message: string; reason?: string },
) {
  const db = getDb();
  const c = await db.case.findUniqueOrThrow({ where: { id: caseId }, include: { order: true } });
  if (!isOpen(c.stage)) return "This case is already closed.";
  if (d.message.trim().length < 10) return "Write a message to both sides.";
  if (!d.refund && (d.reason ?? "").trim().length < 10) return "Give the reason for siding with the seller.";
  const amount = d.refund ? (d.amount && d.amount < c.order.total ? d.amount : c.order.total) : 0;
  const r = await db.case.updateMany({
    where: { id: c.id, stage: { in: [...OPEN_STAGES] } },
    data: {
      stage: d.refund ? "REFUND" : "SELLER_WON",
      sellerFault: d.refund ? d.sellerFault : false,
      decidedById: adminId,
      closedAt: new Date(),
      outcome: d.refund ? "KobaCart decided: refund the buyer." : "KobaCart decided in the seller's favour.",
    },
  });
  if (!r.count) return "This case is already closed.";
  await db.caseMessage.create({
    data: { caseId: c.id, from: "KOBACART", body: d.message.trim().slice(0, 1500) },
  });
  if (d.refund) await runRefund(c.orderId, amount, `KobaCart decision on case ${c.id}`);
  await audit(d.refund ? "case.refund" : "case.seller", c.order.reference, {
    storeId: c.storeId,
    userId: adminId,
    reason: d.refund ? `Refund ${amount} · seller at fault: ${d.sellerFault ? "yes" : "no"}` : d.reason,
  });
  await notify(
    c.orderId,
    "both",
    `${c.order.reference}: KobaCart's decision`,
    [
      d.message.trim().replace(/</g, "&lt;"),
      d.refund
        ? c.order.paymentMethod === "PAYSTACK"
          ? "The refund is processing through Paystack."
          : "The buyer paid by direct transfer, so the seller must send the refund. The buyer confirms when it arrives."
        : "",
    ].filter(Boolean),
  );
  return null;
}

/** Everything the buyer, seller and admin screens show about one case. */
export async function caseView(orderId: string) {
  const c = await getDb().case.findUnique({
    where: { orderId },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      order: { include: { customer: true, store: true, items: true } },
    },
  });
  if (!c) return null;
  const money = (v: number) => formatMoney(v, c.order.store.country as CountryCode);
  return {
    id: c.id,
    orderId: c.orderId,
    reference: c.order.reference,
    store: c.order.store.name,
    storeId: c.storeId,
    buyer: c.order.customer.name,
    total: c.order.total,
    totalText: money(c.order.total),
    pay: c.order.paymentMethod === "PAYSTACK" ? "Paid online" : "Direct transfer",
    online: c.order.paymentMethod === "PAYSTACK",
    reason: c.reason,
    details: c.details ?? "",
    photos: c.photos,
    stage: c.stage,
    offer: (c.offer as Offer | null) ?? null,
    offerText: c.offer
      ? (() => {
          const o = c.offer as Offer;
          return o.kind === "REPLACEMENT"
            ? `A replacement to ${o.address}, with ${o.courier}, expected ${o.eta}`
            : o.kind === "FULL"
              ? `A full refund of ${money(c.order.total)}`
              : `A partial refund of ${money(o.amount ?? 0)}`;
        })()
      : "",
    evidence: (Array.isArray(c.evidence) ? c.evidence : []) as Evidence[],
    outcome: c.outcome ?? "",
    refund: c.order.refundStatus,
    created: c.createdAt.toISOString(),
    messages: c.messages.map((m) => ({ from: m.from, body: m.body, at: m.createdAt.toISOString() })),
    items: c.order.items.map((i) => `${i.quantity}× ${i.name}`).join(", "),
  };
}
export type CaseView = NonNullable<Awaited<ReturnType<typeof caseView>>>;
