"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";

const Details = z.object({
  name: z.string().trim().min(2, "Your store name is too short").max(60),
  description: z.string().trim().max(70, "Keep the description to 70 characters").default(""),
  supportEmail: z
    .string()
    .trim()
    .max(120)
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Check the support email")
    .default(""),
  address: z.string().trim().max(200).default(""),
  returnPolicy: z.enum(["NO_RETURNS", "EXCHANGE_7_DAYS", "REFUND_7_DAYS", "CUSTOM"]),
  returnPolicyText: z.string().trim().max(400).default(""),
  orderPrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,4}$/, "The order prefix must be 2 to 4 letters"),
});

/** Saves Settings → Store details. Buyers see these on the store, receipts and emails. */
export async function saveStoreDetails(
  raw: z.input<typeof Details>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser("/dashboard/settings");
  const store = await getPrimaryStore(user.id);
  if (!store) return { ok: false, error: "Set up your store first." };
  const p = Details.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Please check your changes" };
  const d = p.data;
  if (d.returnPolicy === "CUSTOM" && d.returnPolicyText.length < 5)
    return { ok: false, error: "Write your returns policy" };
  await getDb().store.update({
    where: { id: store.id },
    data: {
      name: d.name,
      description: d.description || null,
      supportEmail: d.supportEmail || null,
      address: d.address || null,
      returnPolicy: d.returnPolicy,
      returnPolicyText: d.returnPolicy === "CUSTOM" ? d.returnPolicyText : null,
      orderPrefix: d.orderPrefix,
    },
  });
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
