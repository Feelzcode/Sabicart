import "server-only";
import { getDb } from "@/server/db";
import { sendEmail } from "@/server/email";
import { quiet } from "@/server/orders/core";

/**
 * Trust & Safety rules, edited in Admin → Trust & Safety → Risk rules.
 * Identity verification and Trusted seller are separate: identity says who a seller is,
 * Trusted seller says how they've served buyers.
 */
export type TrustRules = {
  /** Days after delivery a buyer can still report a problem. */
  reportDays: number;
  /** Email KobaCart and flag the store when this many cases are open at once. */
  flagOn: boolean;
  flagCases: number;
  trusted: {
    auto: boolean;
    orders: number;
    reviews: number;
    rating: number;
    /** Seller-fault complaints must stay below this percentage… */
    rate: number;
    /** …counted only once the seller has this many completed orders. */
    sample: number;
    days: number;
    /** Most cases KobaCart may still be reviewing. */
    unresolved: number;
  };
};

export const DEFAULT_RULES: TrustRules = {
  reportDays: 3,
  flagOn: true,
  flagCases: 3,
  trusted: { auto: true, orders: 20, reviews: 10, rating: 4.5, rate: 2, sample: 25, days: 90, unresolved: 0 },
};

const KEY = "trust.rules";

export async function getRules(): Promise<TrustRules> {
  const row = await getDb().siteSetting.findUnique({ where: { key: KEY } });
  const v = (row?.value ?? {}) as Partial<TrustRules>;
  return { ...DEFAULT_RULES, ...v, trusted: { ...DEFAULT_RULES.trusted, ...(v.trusted ?? {}) } };
}

export async function setRules(r: TrustRules, by: string) {
  await getDb().siteSetting.upsert({
    where: { key: KEY },
    update: { value: r, updatedById: by },
    create: { key: KEY, value: r, updatedById: by },
  });
}

export const OPEN_STAGES = ["OPEN", "OFFERED", "DECLINED", "ESCALATED"] as const;

/** The numbers behind the Trusted seller badge, over the assessment window. */
export async function trustStats(storeId: string, rules?: TrustRules) {
  const r = rules ?? (await getRules());
  const db = getDb();
  const now = Date.now();
  const from = new Date(now - r.trusted.days * 86_400_000);
  const settled = new Date(now - r.reportDays * 86_400_000);
  const [orders, reviews, fault, unresolved, store] = await Promise.all([
    db.order.count({
      where: {
        storeId,
        status: "DELIVERED",
        deliveredAt: { gte: from, lte: settled },
        OR: [{ case: null }, { case: { stage: { notIn: [...OPEN_STAGES] } } }],
      },
    }),
    db.review.aggregate({
      where: { storeId, status: "VISIBLE", createdAt: { gte: from } },
      _count: true,
      _avg: { rating: true },
    }),
    db.case.count({ where: { storeId, sellerFault: true, closedAt: { gte: from } } }),
    db.case.count({ where: { storeId, stage: "ESCALATED" } }),
    db.store.findUnique({ where: { id: storeId }, select: { trustedOverride: true } }),
  ]);
  const rating = reviews._avg.rating ? Math.round(reviews._avg.rating * 10) / 10 : 0;
  const t = r.trusted;
  const rate = orders ? (fault / orders) * 100 : 0;
  const checks = [
    { label: `${t.orders}+ completed orders`, ok: orders >= t.orders, value: `${orders} of ${t.orders}` },
    {
      label: `${t.reviews}+ verified reviews`,
      ok: reviews._count >= t.reviews,
      value: `${reviews._count} of ${t.reviews}`,
    },
    {
      label: `Average rating ${t.rating} or higher`,
      ok: rating >= t.rating,
      value: rating ? `${rating} ★` : "No reviews yet",
    },
    {
      label: `Seller-fault complaints below ${t.rate}%`,
      ok: orders < t.sample || rate < t.rate,
      value: orders < t.sample ? `Counted from ${t.sample} orders · ${fault} so far` : `${rate.toFixed(1)}%`,
    },
    {
      label: "No cases waiting on KobaCart",
      ok: unresolved <= t.unresolved,
      value: unresolved ? `${unresolved} open` : "None",
    },
  ];
  const automatic = t.auto && checks.every((c) => c.ok);
  const override = store?.trustedOverride ?? null;
  return {
    orders,
    reviews: reviews._count,
    rating,
    fault,
    unresolved,
    checks,
    automatic,
    override,
    trusted: override ?? automatic,
  };
}

/** What buyers see on a store: only real, checked information. */
export async function storeTrust(storeId: string) {
  const db = getDb();
  const [stats, completed, owner, list] = await Promise.all([
    trustStats(storeId),
    db.order.count({ where: { storeId, status: "DELIVERED" } }),
    db.store.findUnique({ where: { id: storeId }, select: { owner: { select: { phoneVerifiedAt: true } } } }),
    db.review.findMany({
      where: { storeId, status: "VISIBLE" },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        buyerName: true,
        rating: true,
        body: true,
        reply: true,
        productName: true,
        createdAt: true,
        id: true,
      },
    }),
  ]);
  const all = await db.review.aggregate({
    where: { storeId, status: "VISIBLE" },
    _count: true,
    _avg: { rating: true },
  });
  return {
    trusted: stats.trusted,
    phone: Boolean(owner?.owner.phoneVerifiedAt),
    completed,
    count: all._count,
    rating: all._count >= 5 && all._avg.rating ? Math.round(all._avg.rating * 10) / 10 : null,
    reviews: list.map((r) => ({
      id: r.id,
      who: r.buyerName,
      stars: r.rating,
      text: r.body ?? "",
      reply: r.reply ?? "",
      product: r.productName ?? "",
      date: r.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }),
    })),
  };
}

export const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? "")
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

export async function tellAdmins(subject: string, text: string) {
  await Promise.all(
    adminEmails().map((to) =>
      quiet(
        sendEmail({
          to,
          subject,
          text,
          html: `<pre style="font:14px/1.5 sans-serif;white-space:pre-wrap">${text.replace(/</g, "&lt;")}</pre>`,
        }),
      ),
    ),
  );
}

/** Admin audit trail. Every admin decision goes through here. */
export async function audit(
  action: string,
  target: string,
  opts: {
    storeId?: string | null;
    userId?: string | null;
    reason?: string;
    meta?: Record<string, unknown>;
  } = {},
) {
  await getDb().auditLog.create({
    data: {
      action,
      target,
      storeId: opts.storeId ?? null,
      userId: opts.userId ?? null,
      meta: { ...(opts.meta ?? {}), ...(opts.reason ? { reason: opts.reason } : {}) },
    },
  });
}

/** After a new case: flag the store when too many are open at once. */
export async function riskCheck(storeId: string) {
  const r = await getRules();
  if (!r.flagOn) return;
  const open = await getDb().case.count({ where: { storeId, stage: { in: [...OPEN_STAGES] } } });
  if (open < r.flagCases) return;
  const s = await getDb().store.findUnique({ where: { id: storeId }, select: { name: true, slug: true } });
  await audit("risk.flagged", s?.name ?? storeId, { storeId, reason: `${open} open cases` });
  await tellAdmins(
    `Risk flag: ${s?.name}`,
    `${s?.name} (${s?.slug}) has ${open} open buyer cases. Review it in Admin → Trust & Safety.`,
  );
}

/** Rough language filter for reviews: held for a moderator, never auto-deleted. */
const BAD = /\b(idiots?|stupid|bastards?|fools?|mumu|ashawo|fuck\w*|shit\w*|bitch\w*|olodo|ode)\b/i;
export const needsModeration = (text: string) => BAD.test(text);
