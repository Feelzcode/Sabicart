"use server";

import { type CountryCode, checkLimit, toMinor } from "@sabicart/core";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db";
import { planFor } from "@/server/plan";
import { getPrimaryStore, requireUser } from "@/server/session";

type R = { ok: true } | { ok: false; error: string };

async function ctx() {
  const user = await requireUser("/dashboard/delivery");
  const store = await getPrimaryStore(user.id);
  if (!store) return null;
  return { user, store, plan: await planFor(store.ownerId) };
}

/** Options shown at checkout that count towards the plan (pickup doesn't). */
const counted = (storeId: string, except?: string) =>
  getDb().deliveryZone.count({
    where: { storeId, active: true, method: { not: "PICKUP" }, ...(except ? { id: { not: except } } : {}) },
  });

const Opt = z
  .object({
    id: z.string().max(40).optional(),
    name: z.string().trim().min(2, "Give this option a name buyers will understand").max(40),
    method: z.enum(["FIXED", "QUOTE", "RIDER", "PICKUP"]),
    fee: z.number().min(0).max(10_000_000).default(0),
    lo: z.number().min(0).max(10_000_000).nullable().default(null),
    hi: z.number().min(0).max(10_000_000).nullable().default(null),
    areas: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
    eta: z.string().trim().max(40).default(""),
    by: z.string().trim().max(60).default(""),
    address: z.string().trim().max(200).default(""),
    active: z.boolean().default(true),
  })
  .superRefine((v, c) => {
    if (v.method === "RIDER" && !(v.lo && v.hi))
      c.addIssue({ code: "custom", message: "Add what the rider usually charges, from and to" });
    if (v.lo && v.hi && v.lo > v.hi)
      c.addIssue({ code: "custom", message: "The “from” amount should be lower than the “to” amount" });
    if (v.method === "PICKUP" && !v.address)
      c.addIssue({ code: "custom", message: "Add the pickup address" });
  });
export type OptInput = z.input<typeof Opt>;

export async function saveOption(input: OptInput): Promise<R & { hidden?: boolean }> {
  const c = await ctx();
  if (!c) return { ok: false, error: "No store found." };
  const p = Opt.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Please check the details." };
  const v = p.data;
  const db = getDb();
  const cc = c.store.country as CountryCode;
  const existing = v.id
    ? await db.deliveryZone.findFirst({ where: { id: v.id, storeId: c.store.id } })
    : null;
  if (v.id && !existing) return { ok: false, error: "That option no longer exists. Refresh the page." };
  let active = v.active;
  let hidden = false;
  if (active && v.method !== "PICKUP") {
    const n = await counted(c.store.id, existing?.id);
    if (checkLimit(c.plan, "maxDeliveryZones", n)) {
      if (existing && !existing.active) active = false;
      else if (!existing) {
        active = false;
        hidden = true;
      } else if (existing.method === "PICKUP") {
        return { ok: false, error: "You've used all the delivery options on your plan. Hide one first." };
      }
    }
  }
  const data = {
    name: v.name,
    method: v.method,
    isPickup: v.method === "PICKUP",
    fee: v.method === "FIXED" ? toMinor(v.fee, cc) : 0,
    feeLow: v.method === "QUOTE" || v.method === "RIDER" ? (v.lo ? toMinor(v.lo, cc) : null) : null,
    feeHigh: v.method === "QUOTE" || v.method === "RIDER" ? (v.hi ? toMinor(v.hi, cc) : null) : null,
    areas: v.method === "PICKUP" ? [] : [...new Set(v.areas)],
    eta: v.eta || null,
    deliveredBy: v.method === "PICKUP" ? null : v.by || null,
    pickupAddress: v.method === "PICKUP" ? v.address : null,
    active,
  };
  if (existing) await db.deliveryZone.update({ where: { id: existing.id }, data });
  else {
    const last = await db.deliveryZone.aggregate({
      where: { storeId: c.store.id },
      _max: { position: true },
    });
    await db.deliveryZone.create({
      data: { ...data, storeId: c.store.id, position: (last._max.position ?? -1) + 1 },
    });
  }
  revalidatePath("/dashboard/delivery");
  return { ok: true, hidden };
}

export async function toggleOption(id: string, on: boolean): Promise<R> {
  const c = await ctx();
  if (!c) return { ok: false, error: "No store found." };
  const db = getDb();
  const z0 = await db.deliveryZone.findFirst({ where: { id, storeId: c.store.id } });
  if (!z0) return { ok: false, error: "That option no longer exists. Refresh the page." };
  if (on && z0.method !== "PICKUP") {
    const msg = checkLimit(c.plan, "maxDeliveryZones", await counted(c.store.id, id));
    if (msg) return { ok: false, error: msg };
  }
  if (!on) {
    const left = await db.deliveryZone.count({
      where: { storeId: c.store.id, active: true, id: { not: id } },
    });
    if (!left) return { ok: false, error: "Keep at least one option on, so buyers can check out." };
  }
  await db.deliveryZone.update({ where: { id }, data: { active: on } });
  revalidatePath("/dashboard/delivery");
  return { ok: true };
}

export async function deleteOption(id: string): Promise<R> {
  const c = await ctx();
  if (!c) return { ok: false, error: "No store found." };
  const db = getDb();
  const left = await db.deliveryZone.count({ where: { storeId: c.store.id, active: true, id: { not: id } } });
  if (!left) return { ok: false, error: "Keep at least one option on, so buyers can check out." };
  // Past orders keep their own copy of the option's name, so they're not affected.
  await db.deliveryZone.deleteMany({ where: { id, storeId: c.store.id } });
  revalidatePath("/dashboard/delivery");
  return { ok: true };
}

export async function saveFreeMin(on: boolean, amount: number): Promise<R> {
  const c = await ctx();
  if (!c) return { ok: false, error: "No store found." };
  if (on && !(amount > 0)) return { ok: false, error: "Enter the order amount for free delivery." };
  await getDb().store.update({
    where: { id: c.store.id },
    data: { freeDeliveryMin: on ? toMinor(amount, c.store.country as CountryCode) : null },
  });
  revalidatePath("/dashboard/delivery");
  return { ok: true };
}

/** "Tell me when automatic delivery is ready." */
export async function autoDeliveryWaitlist(): Promise<R> {
  const c = await ctx();
  if (!c) return { ok: false, error: "No store found." };
  const db = getDb();
  const key = "waitlist.autodelivery";
  const row = await db.siteSetting.findUnique({ where: { key } });
  const list = new Set(((row?.value ?? []) as string[]).filter((x) => typeof x === "string"));
  list.add(c.store.id);
  await db.siteSetting.upsert({
    where: { key },
    update: { value: [...list] },
    create: { key, value: [...list] },
  });
  revalidatePath("/dashboard/delivery");
  return { ok: true };
}
