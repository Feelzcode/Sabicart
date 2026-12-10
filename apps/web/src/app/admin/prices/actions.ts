"use server";

import {
  type Catalog,
  DEFAULT_CATALOG,
  type FeatureState,
  PAID_FEATURES,
  type PaidFeature,
} from "@sabicart/core";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/server/admin";
import { endPlan, type Features, getFeatures, grantPlan, setCatalog, setFeatures } from "@/server/billing";
import { getDb } from "@/server/db";

const kobo = (n: unknown) => {
  const v = Math.round(Number(n) * 100);
  return Number.isFinite(v) && v > 0 && v < 100_000_000_00 ? v : null;
};

/** Prices arrive in naira from the form and are stored in kobo. */
export async function savePrices(input: {
  plans: { GROWTH: { MONTHLY: number; YEARLY: number }; PRO: { MONTHLY: number; YEARLY: number } };
  slots: number;
  tplGrowth: number;
  tplPro: number;
  badge: number;
  domainConnect: number;
  domainNew: number;
  tlds: [string, number][];
  wa: [number, number][];
}): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const need = (n: unknown, what: string) => {
    const v = kobo(n);
    if (v === null) throw new Error(`Check the price for ${what}.`);
    return v;
  };
  try {
    const c: Catalog = {
      GROWTH: {
        MONTHLY: need(input.plans.GROWTH.MONTHLY, "Growth monthly"),
        YEARLY: need(input.plans.GROWTH.YEARLY, "Growth yearly"),
      },
      PRO: {
        MONTHLY: need(input.plans.PRO.MONTHLY, "Pro monthly"),
        YEARLY: need(input.plans.PRO.YEARLY, "Pro yearly"),
      },
      slots: need(input.slots, "+20 product slots"),
      tplGrowth: need(input.tplGrowth, "Growth templates"),
      tplPro: need(input.tplPro, "Pro Luxury templates"),
      badge: need(input.badge, "badge removal"),
      domainConnect: need(input.domainConnect, "connecting a domain"),
      domainNew: need(input.domainNew, "new-domain setup"),
      tlds: input.tlds
        .filter(([t]) => /^\.[a-z.]{2,20}$/.test(t.trim().toLowerCase()))
        .map(([t, p]) => [t.trim().toLowerCase(), need(p, t)] as [string, number]),
      wa: input.wa.map(
        ([n, p]) => [Math.max(1, Math.round(n)), need(p, `${n} WhatsApp messages`)] as [number, number],
      ),
    };
    if (!c.tlds.length) c.tlds = DEFAULT_CATALOG.tlds;
    await setCatalog(c, admin.id);
    await getDb().auditLog.create({ data: { userId: admin.id, action: "admin.prices", meta: c as object } });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't save" };
  }
}

export async function setFeature(k: PaidFeature, s: FeatureState): Promise<{ ok: boolean }> {
  const admin = await requireAdmin();
  if (!PAID_FEATURES.some(([x]) => x === k) || !["live", "soon", "off"].includes(s)) return { ok: false };
  const f: Features = { ...(await getFeatures()), [k]: s };
  await setFeatures(f, admin.id);
  await getDb().auditLog.create({
    data: { userId: admin.id, action: "admin.feature", target: k, meta: { state: s } },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function givePlan(input: {
  email: string;
  plan: "GROWTH" | "PRO";
  until: string;
  note: string;
}): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const u = await getDb().user.findUnique({
    where: { email: input.email.trim().toLowerCase() },
    select: { id: true },
  });
  if (!u) return { ok: false, error: "No seller with that email." };
  const until = new Date(`${input.until}T23:59:00+01:00`);
  if (Number.isNaN(until.getTime()) || until <= new Date())
    return { ok: false, error: "Pick an end date in the future." };
  if (input.plan !== "GROWTH" && input.plan !== "PRO") return { ok: false, error: "Pick a plan." };
  await grantPlan(u.id, input.plan, until, input.note, admin.id);
  revalidatePath("/admin/prices");
  return { ok: true };
}

export async function endGiven(userId: string): Promise<{ ok: boolean }> {
  const admin = await requireAdmin();
  await endPlan(userId, admin.id, "ended by admin");
  revalidatePath("/admin/prices");
  return { ok: true };
}

/** Admin finished the domain work (registered and/or connected in Vercel), or it couldn't be done. */
export async function setDomainStatus(
  domainId: string,
  status: "VERIFIED" | "FAILED",
): Promise<{ ok: boolean }> {
  const admin = await requireAdmin();
  const db = getDb();
  const d = await db.domain.findUnique({
    where: { id: domainId },
    include: { store: { select: { id: true, name: true, owner: { select: { email: true } } } } },
  });
  if (!d) return { ok: false };
  await db.domain.update({
    where: { id: d.id },
    data: { status, verifiedAt: status === "VERIFIED" ? new Date() : null, lastCheckedAt: new Date() },
  });
  await db.purchase.updateMany({
    where: { storeId: d.storeId, kind: { in: ["DOMAIN_CONNECT", "DOMAIN_NEW"] }, status: "PAID" },
    data: { done: true },
  });
  await db.auditLog.create({
    data: {
      userId: admin.id,
      storeId: d.storeId,
      action: `admin.domain_${status.toLowerCase()}`,
      target: d.hostname,
    },
  });
  if (status === "VERIFIED") {
    const { sendEmail, layout } = await import("@/server/email");
    await sendEmail({
      to: d.store.owner.email,
      subject: `${d.hostname} is live`,
      text: `Your store ${d.store.name} now opens at https://${d.hostname}. SSL is on.`,
      html: layout(
        "Your domain is live",
        `<p>Your store <b>${d.store.name}</b> now opens at <a href="https://${d.hostname}">${d.hostname}</a>. SSL is on.</p>`,
      ),
    }).catch(() => undefined);
  }
  revalidatePath("/admin/prices");
  return { ok: true };
}
