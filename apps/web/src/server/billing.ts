import "server-only";
import {
  type Catalog,
  DEFAULT_CATALOG,
  DEFAULT_FEATURES,
  type FeatureState,
  type Interval,
  type PaidFeature,
  PLANS,
  type PlanId,
  planPrice,
  productLimit,
  SLOT_PACK,
  type TemplateTier,
  templateAccess,
  templatePrice,
  unusedValue,
} from "@sabicart/core";
import { env } from "@/env";
import { TEMPLATES, tierOf } from "@/lib/templates";
import { decrypt, encrypt, randomToken } from "./crypto";
import { getDb } from "./db";
import { layout, sendEmail } from "./email";
import { PaystackError, paystackPost, verifyTransaction } from "./paystack";
import { getTemplateRules } from "./settings";

/* ───────────── Prices and paid-feature switches (edited in /admin/prices) ───────────── */

export async function getCatalog(): Promise<Catalog> {
  try {
    const row = await getDb().siteSetting.findUnique({ where: { key: "billing.catalog" } });
    const v = (row?.value ?? {}) as Partial<Catalog>;
    return {
      ...DEFAULT_CATALOG,
      ...v,
      GROWTH: { ...DEFAULT_CATALOG.GROWTH, ...v.GROWTH },
      PRO: { ...DEFAULT_CATALOG.PRO, ...v.PRO },
    };
  } catch {
    return DEFAULT_CATALOG;
  }
}

export async function setCatalog(c: Catalog, userId: string) {
  await getDb().siteSetting.upsert({
    where: { key: "billing.catalog" },
    update: { value: c as object, updatedById: userId },
    create: { key: "billing.catalog", value: c as object, updatedById: userId },
  });
}

export type Features = Record<PaidFeature, FeatureState>;
export async function getFeatures(): Promise<Features> {
  try {
    const row = await getDb().siteSetting.findUnique({ where: { key: "billing.features" } });
    return { ...DEFAULT_FEATURES, ...((row?.value ?? {}) as Partial<Features>) };
  } catch {
    return DEFAULT_FEATURES;
  }
}

export async function setFeatures(f: Features, userId: string) {
  await getDb().siteSetting.upsert({
    where: { key: "billing.features" },
    update: { value: f, updatedById: userId },
    create: { key: "billing.features", value: f, updatedById: userId },
  });
}

/* ───────────── What a store or account owns ───────────── */

export async function storeExtras(storeId: string) {
  const rows = await getDb().purchase.findMany({
    where: { storeId, status: "PAID", kind: { in: ["SLOTS", "BADGE", "DOMAIN_CONNECT", "DOMAIN_NEW"] } },
    select: { kind: true, paidAt: true, expiresAt: true, item: true },
    orderBy: { paidAt: "desc" },
  });
  const now = Date.now();
  const slots = rows.find((r) => r.kind === "SLOTS");
  const badge = rows.find((r) => r.kind === "BADGE" && r.expiresAt && r.expiresAt.getTime() > now);
  return {
    slots: Boolean(slots),
    slotsAt: slots?.paidAt ?? null,
    badgeUntil: badge?.expiresAt ?? null,
    domainSetup: rows.some((r) => r.kind === "DOMAIN_CONNECT" || r.kind === "DOMAIN_NEW"),
  };
}

export async function ownedTemplates(userId: string): Promise<string[]> {
  const rows = await getDb().purchase.findMany({
    where: { userId, kind: "TEMPLATE", status: "PAID" },
    select: { item: true },
  });
  return rows.map((r) => r.item);
}

/** How many products a store may have: its plan, the bought top-up, and the old 25 for early Starter sellers. */
export async function productCap(storeId: string, ownerId: string, plan: PlanId): Promise<number> {
  const [x, u] = await Promise.all([
    storeExtras(storeId),
    getDb().user.findUnique({ where: { id: ownerId }, select: { planVersion: true } }),
  ]);
  return productLimit(plan, { slots: x.slots, legacy: u?.planVersion === 1 });
}

/** True when the store shows no "Powered by KobaCart" badge (paid plan, or the yearly removal). */
export async function badgeHidden(storeId: string, plan: PlanId): Promise<boolean> {
  if (plan !== "STARTER") return true;
  return Boolean((await storeExtras(storeId)).badgeUntil);
}

export async function waBalance(userId: string): Promise<number> {
  const r = await getDb().waLedger.aggregate({ where: { userId }, _sum: { delta: true } });
  return r._sum.delta ?? 0;
}

/** The tier of each template after admin rules, and whether this account may publish it. */
export async function templateStatus(userId: string, plan: PlanId) {
  const [rules, owned] = await Promise.all([getTemplateRules(), ownedTemplates(userId)]);
  return TEMPLATES.map((t) => {
    const tier = tierOf(t.id, rules);
    return { id: t.id, tier, access: templateAccess(tier, plan, owned.includes(t.id)) };
  });
}

/* ───────────── Checkout ───────────── */

export type Item =
  | { kind: "PLAN"; plan: "GROWTH" | "PRO"; interval: Interval }
  | { kind: "SLOTS" }
  | { kind: "TEMPLATE"; id: string }
  | { kind: "BADGE" }
  | { kind: "DOMAIN_CONNECT"; host?: string }
  | { kind: "DOMAIN_NEW"; name: string; tld: string }
  | { kind: "WA_CREDITS"; size: number };

export interface Line {
  kind: Item["kind"];
  item: string;
  label: string;
  amount: number;
  meta?: Record<string, unknown>;
}

export const HOST_RE = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;
export const NAME_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

async function currentSub(userId: string) {
  return getDb().subscription.findUnique({ where: { userId } });
}

/** Works out exactly what the seller will pay. Throws a plain-English message if something can't be bought. */
export async function quote(userId: string, storeId: string | null, items: Item[]) {
  const [cat, feat, sub, { planFor }] = await Promise.all([
    getCatalog(),
    getFeatures(),
    currentSub(userId),
    import("./plan"),
  ]);
  const plan = await planFor(userId);
  const planItem = items.find((i) => i.kind === "PLAN") as Extract<Item, { kind: "PLAN" }> | undefined;
  const planAfter: PlanId = planItem?.plan ?? plan;
  const need = (k: PaidFeature, what: string) => {
    if (feat[k] !== "live") throw new Error(`${what} isn't available yet.`);
  };
  const extras = storeId ? await storeExtras(storeId) : null;
  const lines: Line[] = [];
  let credit = 0;
  let creditLeft = 0;
  for (const it of items) {
    if (it.kind === "PLAN") {
      need("subs", "Upgrading");
      const rank = { STARTER: 0, GROWTH: 1, PRO: 2 };
      if (rank[it.plan] < rank[plan]) throw new Error("To move to a smaller plan, use “Move to” instead.");
      if (it.plan === plan && sub?.interval === it.interval && sub.status === "ACTIVE" && !sub.graceUntil)
        throw new Error(`You're already on ${PLANS[plan].name}.`);
      const amount = planPrice(cat, it.plan, it.interval);
      const unused =
        plan !== "STARTER" && sub ? unusedValue(sub.paidAmount, sub.periodStart, sub.currentPeriodEnd) : 0;
      const available = unused + (sub?.credit ?? 0);
      credit = Math.min(available, amount);
      creditLeft = available - credit;
      lines.push({
        kind: "PLAN",
        item: `${it.plan}:${it.interval}`,
        label: `${PLANS[it.plan].name} · ${it.interval === "YEARLY" ? "yearly" : "monthly"}`,
        amount,
        meta: { unused, creditLeft },
      });
    } else if (it.kind === "SLOTS") {
      need("slots", "Extra product slots");
      if (!storeId) throw new Error("Pick a store first.");
      if (extras?.slots)
        throw new Error("This store already has its +20 product slots. Each store can buy them once.");
      lines.push({ kind: "SLOTS", item: "slots", label: `+${SLOT_PACK} product slots`, amount: cat.slots });
    } else if (it.kind === "TEMPLATE") {
      need("tpl", "Buying templates");
      const t = TEMPLATES.find((x) => x.id === it.id);
      if (!t) throw new Error("That template doesn't exist.");
      const tier: TemplateTier = tierOf(t.id, await getTemplateRules());
      const owned = (await ownedTemplates(userId)).includes(t.id);
      const a = templateAccess(tier, planAfter, owned);
      if (a !== "buy")
        throw new Error(
          a === "upgrade" ? `${t.name} comes with Pro Brand.` : `You can already use ${t.name}.`,
        );
      lines.push({
        kind: "TEMPLATE",
        item: t.id,
        label: `${t.name} template`,
        amount: templatePrice(cat, tier),
      });
    } else if (it.kind === "BADGE") {
      need("badge", "Removing the badge");
      if (planAfter !== "STARTER") throw new Error("Your plan already hides the badge.");
      lines.push({
        kind: "BADGE",
        item: "badge",
        label: "Remove the “Powered by” badge · 1 year",
        amount: cat.badge,
      });
    } else if (it.kind === "DOMAIN_CONNECT") {
      need("domain", "Connecting a domain");
      if (planAfter === "STARTER") throw new Error("Your own domain is on Growth and Pro.");
      if (extras?.domainSetup) throw new Error("This store's domain setup is already paid.");
      const host = it.host
        ?.trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "")
        .replace(/\/.*$/, "");
      if (host && !HOST_RE.test(host))
        throw new Error("That doesn't look like a domain. Try something like yourbrand.com");
      lines.push({
        kind: "DOMAIN_CONNECT",
        item: host || "later",
        label: "Custom domain setup",
        amount: cat.domainConnect,
      });
    } else if (it.kind === "DOMAIN_NEW") {
      need("domainNew", "Buying a new domain");
      if (planAfter === "STARTER") throw new Error("Your own domain is on Growth and Pro.");
      const name = it.name.trim().toLowerCase();
      const tld = cat.tlds.find((t) => t[0] === it.tld);
      if (!NAME_RE.test(name) || !tld) throw new Error("Pick a name and an ending first.");
      lines.push(
        {
          kind: "DOMAIN_NEW",
          item: name + tld[0],
          label: `${name}${tld[0]} · 1 year`,
          amount: tld[1],
          meta: { part: "domain" },
        },
        {
          kind: "DOMAIN_NEW",
          item: name + tld[0],
          label: "Purchase and setup by KobaCart",
          amount: cat.domainNew,
          meta: { part: "setup" },
        },
      );
    } else if (it.kind === "WA_CREDITS") {
      need("wa", "WhatsApp credits");
      if (planAfter === "STARTER") throw new Error("WhatsApp order alerts are on Growth and Pro.");
      const b = cat.wa.find((w) => w[0] === it.size);
      if (!b) throw new Error("Pick a bundle.");
      lines.push({
        kind: "WA_CREDITS",
        item: String(b[0]),
        label: `${b[0]} WhatsApp messages`,
        amount: b[1],
      });
    }
  }
  if (!lines.length) throw new Error("Nothing to pay for.");
  const subtotal = lines.reduce((a, l) => a + l.amount, 0);
  return { lines, subtotal, credit, creditLeft, total: subtotal - credit, plan, planAfter };
}

const isUnique = (e: unknown) => (e as { code?: string })?.code === "P2002";

/**
 * Starts a payment. With a saved card the charge happens straight away; otherwise the seller is sent to
 * Paystack's page. Nothing is unlocked until Paystack confirms the payment (confirmCheckout).
 */
export async function startCheckout(
  userId: string,
  storeId: string | null,
  items: Item[],
  o: { useCard?: boolean; saveCard?: boolean; email: string },
): Promise<{ status: "paid" | "pending" | "failed"; url?: string; error?: string }> {
  const q = await quote(userId, storeId, items);
  const ref = `KC_${randomToken(9).replace(/[^A-Za-z0-9]/g, "")}`;
  const db = getDb();
  await db.purchase.createMany({
    data: q.lines.map((l) => ({
      userId,
      storeId: l.kind === "TEMPLATE" || l.kind === "PLAN" || l.kind === "WA_CREDITS" ? null : storeId,
      kind: l.kind,
      item: l.item,
      amount: l.amount,
      creditUsed: l.kind === "PLAN" ? q.credit : 0,
      checkout: ref,
      meta: { ...l.meta, label: l.label, saveCard: Boolean(o.saveCard) },
    })),
  });
  if (q.total === 0) return { status: (await confirmCheckout(ref)) === "paid" ? "paid" : "failed" };
  const sub = await currentSub(userId);
  if (o.useCard && sub?.cardAuthEnc && sub.cardEmail) {
    try {
      await paystackPost("/transaction/charge_authorization", {
        authorization_code: decrypt(sub.cardAuthEnc),
        email: sub.cardEmail,
        amount: q.total,
        currency: "NGN",
        reference: ref,
        metadata: { kobacart: true, userId },
      });
    } catch (e) {
      await db.purchase.updateMany({
        where: { checkout: ref, status: "PENDING" },
        data: { status: "FAILED" },
      });
      return {
        status: "failed",
        error: e instanceof PaystackError ? e.message : "Your card couldn't be charged.",
      };
    }
    const r = await confirmCheckout(ref);
    return r === "paid" ? { status: "paid" } : { status: r === "failed" ? "failed" : "pending" };
  }
  const init = await paystackPost<{ authorization_url: string }>("/transaction/initialize", {
    email: o.email,
    amount: q.total,
    currency: "NGN",
    reference: ref,
    callback_url: `${env().APP_URL.replace(/\/$/, "")}/dashboard/billing/return`,
    metadata: { kobacart: true, userId, saveCard: Boolean(o.saveCard) },
  });
  return { status: "pending", url: init.authorization_url };
}

type Auth = {
  authorization_code?: string;
  reusable?: boolean;
  brand?: string;
  card_type?: string;
  last4?: string;
  exp_month?: string;
  exp_year?: string;
};

const addPeriod = (d: Date, i: Interval) => {
  const x = new Date(d);
  if (i === "YEARLY") x.setFullYear(x.getFullYear() + 1);
  else x.setMonth(x.getMonth() + 1);
  return x;
};

/**
 * Called from the return page, the webhook and saved-card charges. Safe to call more than once:
 * each item is unlocked exactly once, and only after Paystack says the full amount was paid.
 */
export async function confirmCheckout(ref: string): Promise<"paid" | "pending" | "failed" | "unknown"> {
  const db = getDb();
  const rows = await db.purchase.findMany({ where: { checkout: ref } });
  const uid = rows[0]?.userId;
  if (!uid) return "unknown";
  if (rows.every((r) => r.status !== "PENDING"))
    return rows.some((r) => r.status === "FAILED") ? "failed" : "paid";
  const due = rows.reduce((a, r) => a + r.amount - r.creditUsed, 0);
  let auth: Auth | undefined;
  let email: string | undefined;
  if (due > 0) {
    let t: Awaited<ReturnType<typeof verifyTransaction>> & {
      authorization?: Auth;
      customer?: { email?: string };
    };
    try {
      t = await verifyTransaction(ref);
    } catch {
      return "pending";
    }
    if (t.status !== "success") {
      if (["failed", "reversed"].includes(t.status))
        await db.purchase.updateMany({
          where: { checkout: ref, status: "PENDING" },
          data: { status: "FAILED" },
        });
      return t.status === "failed" || t.status === "reversed" ? "failed" : "pending";
    }
    if (t.amount < due) {
      await db.auditLog.create({
        data: { userId: uid, action: "billing.underpaid", target: ref, meta: { paid: t.amount, due } },
      });
      return "failed";
    }
    auth = t.authorization;
    email = t.customer?.email;
  }
  const now = new Date();
  for (const r of rows) {
    // Claim the row: only one caller can move it from PENDING to PAID.
    const claimed = await db.purchase.updateMany({
      where: { id: r.id, status: "PENDING" },
      data: { status: "PAID", paidAt: now },
    });
    if (!claimed.count) continue;
    try {
      await grant(r, now);
    } catch (e) {
      await db.purchase.update({ where: { id: r.id }, data: { status: isUnique(e) ? "DUPLICATE" : "PAID" } });
      await db.auditLog.create({
        data: {
          userId: r.userId,
          storeId: r.storeId,
          action: isUnique(e) ? "billing.duplicate" : "billing.grant_failed",
          target: r.id,
          meta: { kind: r.kind, error: String(e).slice(0, 300) },
        },
      });
      if (!isUnique(e)) throw e;
    }
  }
  const saveCard = rows.some((r) => (r.meta as { saveCard?: boolean } | null)?.saveCard);
  if (saveCard && auth?.reusable && auth.authorization_code) {
    await db.subscription.upsert({
      where: { userId: uid },
      update: {},
      create: { userId: uid },
    });
    await db.subscription.update({
      where: { userId: uid },
      data: {
        cardAuthEnc: encrypt(auth.authorization_code),
        cardEmail: email ?? null,
        cardBrand: (auth.brand || auth.card_type || "Card").toUpperCase().slice(0, 12),
        cardLast4: auth.last4?.slice(-4) ?? null,
        cardExp:
          auth.exp_month && auth.exp_year ? `${auth.exp_month}/${String(auth.exp_year).slice(-2)}` : null,
        autoRenew: true,
      },
    });
  }
  await db.auditLog.create({
    data: {
      userId: uid,
      storeId: rows.find((r) => r.storeId)?.storeId ?? null,
      action: "billing.paid",
      target: ref,
      meta: { items: rows.map((r) => `${r.kind}:${r.item}`), amount: due },
    },
  });
  return "paid";
}

/** Unlocks one paid item. Unique keys make sure a slot pack or template can never be granted twice. */
async function grant(
  r: Awaited<ReturnType<ReturnType<typeof getDb>["purchase"]["findMany"]>>[number],
  now: Date,
) {
  const db = getDb();
  const meta = (r.meta ?? {}) as Record<string, unknown>;
  switch (r.kind) {
    case "PLAN": {
      const [plan, interval] = r.item.split(":") as ["GROWTH" | "PRO", Interval];
      const data = {
        plan,
        interval,
        status: "ACTIVE" as const,
        periodStart: now,
        currentPeriodEnd: addPeriod(now, interval),
        paidAmount: r.amount,
        credit: Number(meta.creditLeft ?? 0),
        scheduledPlan: null,
        graceUntil: null,
        renewTries: 0,
        remindedAt: null,
        cancelAtPeriodEnd: false,
        grantedById: null,
        grantNote: null,
      };
      await db.subscription.upsert({
        where: { userId: r.userId },
        update: data,
        create: { userId: r.userId, ...data },
      });
      return;
    }
    case "SLOTS":
      if (!r.storeId) return;
      await db.purchase.update({ where: { id: r.id }, data: { slotKey: r.storeId } });
      return;
    case "TEMPLATE":
      await db.purchase.update({ where: { id: r.id }, data: { tplKey: `${r.userId}:${r.item}` } });
      return;
    case "BADGE": {
      const cur = r.storeId ? (await storeExtras(r.storeId)).badgeUntil : null;
      const from = cur && cur > now ? cur : now;
      await db.purchase.update({ where: { id: r.id }, data: { expiresAt: addPeriod(from, "YEARLY") } });
      return;
    }
    case "DOMAIN_CONNECT":
    case "DOMAIN_NEW": {
      if (!r.storeId || r.item === "later" || meta.part === "setup") return;
      await db.domain
        .create({ data: { storeId: r.storeId, hostname: r.item, status: "PENDING" } })
        .catch((e) => {
          if (!isUnique(e)) throw e;
        });
      return;
    }
    case "WA_CREDITS":
      await db.waLedger.create({
        data: { userId: r.userId, delta: Number(r.item), reason: "Bought", ref: r.id },
      });
      return;
  }
}

/* ───────────── Plan changes, cards and renewals ───────────── */

export async function scheduleChange(userId: string, to: PlanId | null) {
  await getDb().subscription.update({ where: { userId }, data: { scheduledPlan: to } });
}

export async function removeCard(userId: string) {
  await getDb().subscription.update({
    where: { userId },
    data: {
      cardAuthEnc: null,
      cardEmail: null,
      cardBrand: null,
      cardLast4: null,
      cardExp: null,
      autoRenew: false,
    },
  });
}

export async function setAutoRenew(userId: string, on: boolean) {
  const s = await currentSub(userId);
  if (on && !s?.cardAuthEnc)
    throw new Error("Save a card first: tick “Save this card” the next time you pay.");
  await getDb().subscription.update({ where: { userId }, data: { autoRenew: on } });
}

/** Gives a plan by hand (sellers who paid by transfer). It ends on `until` unless they pay online before then. */
export async function grantPlan(
  userId: string,
  plan: "GROWTH" | "PRO",
  until: Date,
  note: string,
  adminId: string,
) {
  const data = {
    plan,
    interval: "MONTHLY" as const,
    status: "ACTIVE" as const,
    periodStart: new Date(),
    currentPeriodEnd: until,
    paidAmount: 0,
    scheduledPlan: null,
    graceUntil: null,
    autoRenew: false,
    renewTries: 0,
    grantedById: adminId,
    grantNote: note.slice(0, 200) || null,
  };
  await getDb().subscription.upsert({ where: { userId }, update: data, create: { userId, ...data } });
  await getDb().auditLog.create({
    data: {
      userId: adminId,
      action: "billing.grant",
      target: userId,
      meta: { plan, until: until.toISOString(), note },
    },
  });
}

export async function endPlan(userId: string, adminId: string | null, why: string) {
  await getDb().subscription.update({
    where: { userId },
    data: {
      plan: "STARTER",
      status: "CANCELLED",
      scheduledPlan: null,
      graceUntil: null,
      paidAmount: 0,
      periodStart: null,
      currentPeriodEnd: null,
      grantedById: null,
      grantNote: null,
    },
  });
  await getDb().auditLog.create({
    data: { userId: adminId ?? userId, action: "billing.ended", target: userId, meta: { why } },
  });
  await enforceLimits(userId);
}

/**
 * After a downgrade or an expired plan: products over the limit are unpublished (never deleted),
 * extra delivery areas are switched off and extra stores are paused. Newest ones go first.
 */
export async function enforceLimits(userId: string) {
  const db = getDb();
  const { planFor } = await import("./plan");
  const plan = await planFor(userId);
  const L = PLANS[plan];
  const stores = await db.store.findMany({
    where: { ownerId: userId },
    orderBy: { createdAt: "asc" },
    select: { id: true, status: true },
  });
  for (const [i, s] of stores.entries()) {
    if (i >= L.maxStores && s.status === "ACTIVE")
      await db.store.update({ where: { id: s.id }, data: { status: "PAUSED" } });
    const cap = await productCap(s.id, userId, plan);
    const live = await db.product.findMany({
      where: { storeId: s.id, status: "ACTIVE" },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    });
    if (live.length > cap)
      await db.product.updateMany({
        where: { id: { in: live.slice(cap).map((p) => p.id) } },
        data: { status: "HIDDEN" },
      });
    const zones = await db.deliveryZone.findMany({
      where: { storeId: s.id, active: true, isPickup: false },
      orderBy: { position: "asc" },
      select: { id: true },
    });
    if (L.maxDeliveryZones !== null && zones.length > L.maxDeliveryZones)
      await db.deliveryZone.updateMany({
        where: { id: { in: zones.slice(L.maxDeliveryZones).map((z) => z.id) } },
        data: { active: false },
      });
  }
}

const DAY = 86_400_000;
const GRACE_DAYS = 7;

/** Daily job: reminders, renewals on saved cards, 7 days of grace, then back to Starter. */
export async function runBilling(now = new Date()) {
  const db = getDb();
  const cat = await getCatalog();
  const subs = await db.subscription.findMany({
    where: { plan: { not: "STARTER" }, currentPeriodEnd: { not: null } },
    include: { user: { select: { email: true, firstName: true } } },
  });
  const out = { reminded: 0, renewed: 0, failed: 0, moved: 0, ended: 0 };
  const app = env().APP_URL.replace(/\/$/, "");
  for (const s of subs) {
    const end = s.currentPeriodEnd as Date;
    const target: PlanId = s.scheduledPlan ?? s.plan;
    // Reminder 3 days before renewal, once per period.
    if (
      end.getTime() - now.getTime() < 3 * DAY &&
      end > now &&
      (!s.remindedAt || s.remindedAt < (s.periodStart ?? end))
    ) {
      const price = planPrice(cat, target, s.interval);
      const auto = s.autoRenew && s.cardAuthEnc && target !== "STARTER";
      await sendEmail({
        to: s.user.email,
        subject:
          target === "STARTER"
            ? `Your ${PLANS[s.plan].name} plan ends soon`
            : `Your KobaCart plan renews soon`,
        text:
          target === "STARTER"
            ? `Your ${PLANS[s.plan].name} plan ends on ${end.toDateString()}. You'll move to Starter. Nothing is deleted.`
            : auto
              ? `We'll charge ${fmt(price)} to your card ending ${s.cardLast4} on ${end.toDateString()} for ${PLANS[target].name}.`
              : `Your ${PLANS[target].name} plan ends on ${end.toDateString()}. Renew for ${fmt(price)}: ${app}/dashboard/billing`,
        html: layout(
          "Plan renewal",
          `<p>${
            target === "STARTER"
              ? `Your ${PLANS[s.plan].name} plan ends on <b>${end.toDateString()}</b>. You'll move to Starter. Nothing is deleted.`
              : auto
                ? `We'll charge <b>${fmt(price)}</b> to your card ending ${s.cardLast4} on ${end.toDateString()} for ${PLANS[target].name}.`
                : `Your ${PLANS[target].name} plan ends on <b>${end.toDateString()}</b>. <a href="${app}/dashboard/billing">Renew for ${fmt(price)}</a>.`
          }</p>`,
        ),
      }).catch(() => undefined);
      await db.subscription.update({ where: { id: s.id }, data: { remindedAt: now } });
      out.reminded++;
    }
    if (end > now) continue;
    if (target === "STARTER") {
      await endPlan(s.userId, null, s.scheduledPlan ? "scheduled" : "expired");
      out.moved++;
      continue;
    }
    // Renew on the saved card (once a day while in grace).
    if (s.autoRenew && s.cardAuthEnc && s.cardEmail && s.renewTries < GRACE_DAYS) {
      const items: Item[] = [{ kind: "PLAN", plan: target as "GROWTH" | "PRO", interval: s.interval }];
      const amount = planPrice(cat, target, s.interval);
      const credit = Math.min(s.credit, amount);
      const ref = `KC_R_${randomToken(8).replace(/[^A-Za-z0-9]/g, "")}`;
      await db.purchase.create({
        data: {
          userId: s.userId,
          kind: "PLAN",
          item: `${target}:${s.interval}`,
          amount,
          creditUsed: credit,
          checkout: ref,
          meta: { label: `${PLANS[target].name} renewal`, creditLeft: s.credit - credit, renewal: true },
        },
      });
      let ok = false;
      try {
        if (amount - credit > 0)
          await paystackPost("/transaction/charge_authorization", {
            authorization_code: decrypt(s.cardAuthEnc),
            email: s.cardEmail,
            amount: amount - credit,
            currency: "NGN",
            reference: ref,
            metadata: { kobacart: true, userId: s.userId, renewal: true },
          });
        ok = (await confirmCheckout(ref)) === "paid";
      } catch {
        await db.purchase.updateMany({
          where: { checkout: ref, status: "PENDING" },
          data: { status: "FAILED" },
        });
      }
      void items;
      if (ok) {
        out.renewed++;
        continue;
      }
    }
    // No card, or the charge failed: 7 days of grace, then Starter.
    if (!s.graceUntil) {
      await db.subscription.update({
        where: { id: s.id },
        data: {
          status: "PAST_DUE",
          graceUntil: new Date(end.getTime() + GRACE_DAYS * DAY),
          renewTries: { increment: 1 },
        },
      });
      await sendEmail({
        to: s.user.email,
        subject: "We couldn't renew your KobaCart plan",
        text: `Your ${PLANS[target].name} plan keeps working for ${GRACE_DAYS} more days. Pay here to keep it: ${app}/dashboard/billing`,
        html: layout(
          "Plan not renewed",
          `<p>Your ${PLANS[target].name} plan keeps working for ${GRACE_DAYS} more days. <a href="${app}/dashboard/billing">Pay now to keep it</a>. Nothing is deleted.</p>`,
        ),
      }).catch(() => undefined);
      out.failed++;
    } else if (s.graceUntil <= now) {
      await endPlan(s.userId, null, "grace ended");
      out.ended++;
    } else {
      await db.subscription.update({ where: { id: s.id }, data: { renewTries: { increment: 1 } } });
    }
  }
  return out;
}

const fmt = (kobo: number) => `₦${Math.round(kobo / 100).toLocaleString("en-NG")}`;
