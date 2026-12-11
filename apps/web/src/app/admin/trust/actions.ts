"use server";

import { type CountryCode, toMinor } from "@sabicart/core";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/server/admin";
import { addMessage, decide } from "@/server/cases";
import { completeRequest } from "@/server/data-requests";
import { getDb } from "@/server/db";
import { moderate } from "@/server/reviews";
import { audit, setRules } from "@/server/trust";

type R = { ok: boolean; error?: string };
const done = (e: string | null, ...paths: string[]): R => {
  for (const p of ["/admin/trust", ...paths]) revalidatePath(p);
  return e ? { ok: false, error: e } : { ok: true };
};

export async function decideCase(
  orderId: string,
  v: { refund: boolean; amount?: number; sellerFault: boolean; message: string; reason?: string },
): Promise<R> {
  const admin = await requireAdmin();
  const c = await getDb().case.findUnique({ where: { orderId }, include: { store: true } });
  if (!c) return { ok: false, error: "Case not found." };
  const amount = v.amount ? toMinor(v.amount, c.store.country as CountryCode) : undefined;
  return done(await decide(c.id, admin.id, { ...v, amount }), `/admin/trust/cases/${orderId}`);
}

export async function adminMessage(orderId: string, body: string): Promise<R> {
  await requireAdmin();
  const c = await getDb().case.findUnique({ where: { orderId } });
  if (!c) return { ok: false, error: "Case not found." };
  return done(await addMessage(c.id, "KOBACART", body), `/admin/trust/cases/${orderId}`);
}

const Rules = z.object({
  reportDays: z.number().int().min(1).max(30),
  flagOn: z.boolean(),
  flagCases: z.number().int().min(1).max(50),
  trusted: z.object({
    auto: z.boolean(),
    orders: z.number().int().min(1).max(10000),
    reviews: z.number().int().min(0).max(10000),
    rating: z.number().min(1).max(5),
    rate: z.number().min(0).max(100),
    sample: z.number().int().min(1).max(10000),
    days: z.number().int().min(7).max(365),
    unresolved: z.number().int().min(0).max(100),
  }),
});

export async function saveRules(input: unknown, reason: string): Promise<R> {
  const admin = await requireAdmin();
  const p = Rules.safeParse(input);
  if (!p.success) return { ok: false, error: "Check the numbers." };
  if (reason.trim().length < 5) return { ok: false, error: "Give the reason for the change." };
  await setRules(p.data, admin.id);
  await audit("trust.rules", "Risk rules", { userId: admin.id, reason, meta: { rules: p.data } });
  return done(null);
}

export async function setTrusted(slug: string, value: "auto" | "on" | "off", reason: string): Promise<R> {
  const admin = await requireAdmin();
  if (reason.trim().length < 5) return { ok: false, error: "Give the reason." };
  const s = await getDb().store.findUnique({ where: { slug: slug.trim().toLowerCase() } });
  if (!s) return { ok: false, error: "No store with that link name." };
  const v = value === "auto" ? null : value === "on";
  await getDb().store.update({ where: { id: s.id }, data: { trustedOverride: v } });
  await audit("trust.override", s.name, { storeId: s.id, userId: admin.id, reason: `${value}: ${reason}` });
  return done(null);
}

export async function moderateReview(
  id: string,
  action: "KEEP" | "HIDE" | "SHOW",
  reason: string,
): Promise<R> {
  const admin = await requireAdmin();
  return done(await moderate(id, admin.id, action, reason));
}

export async function finishData(id: string, note: string): Promise<R> {
  const admin = await requireAdmin();
  return done(await completeRequest(id, admin.id, note));
}
