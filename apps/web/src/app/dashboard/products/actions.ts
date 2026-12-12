"use server";

import { CONFIG_LIMITS, type CountryCode, priceFloor, slugify, toMinor } from "@sabicart/core";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";
import { isOurImage, storageReady, type UploadTicket, uploadTicket } from "@/server/storage";

async function myStore() {
  const user = await requireUser("/dashboard/products");
  const store = await getPrimaryStore(user.id);
  if (!store) throw new Error("Set up your store first");
  return { user, store };
}

export async function getUploadTicket(): Promise<
  { ok: true; ticket: UploadTicket } | { ok: false; error: string }
> {
  const { store } = await myStore();
  if (!storageReady())
    return { ok: false, error: "Photo uploads aren't switched on yet. Add the Cloudinary keys in Vercel." };
  return { ok: true, ticket: uploadTicket(`sabicart/${store.id}/products`) };
}

const schema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Add a product name").max(120),
  price: z.number().positive("Add a price").max(1_000_000_000),
  compareAt: z.number().positive().nullable(),
  stock: z.number().int().min(0).max(1_000_000),
  visible: z.boolean(),
  category: z.string().trim().max(60).nullable(),
  summary: z.string().trim().max(140),
  facts: z.array(z.string().trim().max(40)).max(4),
  description: z.string().trim().max(5000),
  options: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(30),
        values: z.array(z.string().trim().min(1).max(40)).min(1).max(30),
        /** Extra cost of each choice, same order as values, in major units (₦). 0 = no change. */
        adds: z.array(z.number().min(0).max(100_000_000)).max(30).optional().default([]),
      }),
    )
    .max(3),
  extras: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Name each extra").max(CONFIG_LIMITS.extraName),
        price: z.number().positive("Give each extra a price").max(100_000_000),
      }),
    )
    .max(CONFIG_LIMITS.extras, `Up to ${CONFIG_LIMITS.extras} extras`)
    .optional()
    .default([]),
  questions: z
    .array(
      z.object({
        label: z.string().trim().min(1, "Write each question").max(CONFIG_LIMITS.questionLabel),
        type: z.enum(["text", "long", "date"]),
        required: z.boolean(),
        hint: z.string().trim().max(CONFIG_LIMITS.hint).optional().default(""),
      }),
    )
    .max(CONFIG_LIMITS.questions, `Up to ${CONFIG_LIMITS.questions} questions`)
    .optional()
    .default([]),
  images: z
    .array(
      z.object({
        url: z.string().url(),
        key: z.string().max(300),
        width: z.number().int().nullable(),
        height: z.number().int().nullable(),
      }),
    )
    .max(8),
});
export type ProductInput = z.input<typeof schema>;

export async function saveProduct(
  input: ProductInput,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const { store } = await myStore();
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the product details" };
  const d = parsed.data;
  if (d.images.some((i) => !isOurImage(i.url)))
    return { ok: false, error: "One of the photos didn't upload properly. Remove it and try again." };
  if (d.compareAt !== null && d.compareAt <= d.price)
    return { ok: false, error: "The old price must be higher than the price" };
  const db = getDb();
  const country = store.country as CountryCode;
  const { getPriceFloors } = await import("@/server/settings");
  const floor = priceFloor(store.currency, await getPriceFloors());
  if (toMinor(d.price, country) < floor) {
    const { formatMoney } = await import("@sabicart/core");
    return { ok: false, error: `The lowest price you can set is ${formatMoney(floor, country)}.` };
  }
  if (new Set(d.extras.map((x) => x.name.toLowerCase())).size !== d.extras.length)
    return { ok: false, error: "Two extras have the same name. Give each one its own name." };

  if (!d.id) {
    const { planFor } = await import("@/server/plan");
    const count = await db.product.count({ where: { storeId: store.id, status: { not: "ARCHIVED" } } });
    const plan = await planFor(store.ownerId);
    const { productCap } = await import("@/server/billing");
    const cap = await productCap(store.id, store.ownerId, plan);
    if (count >= cap)
      return {
        ok: false,
        error: `Your store can have ${cap} products on ${plan === "STARTER" ? "Starter" : plan === "GROWTH" ? "Growth" : "Pro Brand"}. Add 20 more once in Plan & billing, or upgrade.`,
      };
  } else {
    const own = await db.product.findFirst({ where: { id: d.id, storeId: store.id }, select: { id: true } });
    if (!own) return { ok: false, error: "Product not found" };
  }

  let categoryId: string | null = null;
  if (d.category) {
    const slug = slugify(d.category) || "other";
    const cat = await db.category.upsert({
      where: { storeId_slug: { storeId: store.id, slug } },
      update: {},
      create: {
        storeId: store.id,
        name: d.category,
        slug,
        position: await db.category.count({ where: { storeId: store.id } }),
      },
    });
    categoryId = cat.id;
  }

  const base = slugify(d.name) || "product";
  let slug = base;
  for (let n = 2; ; n++) {
    const clash = await db.product.findFirst({
      where: { storeId: store.id, slug, NOT: d.id ? { id: d.id } : undefined },
      select: { id: true },
    });
    if (!clash) break;
    slug = `${base}-${n}`;
  }

  const data = {
    name: d.name,
    slug,
    price: toMinor(d.price, country),
    compareAtPrice: d.compareAt === null ? null : toMinor(d.compareAt, country),
    stock: d.stock,
    status: d.visible ? ("ACTIVE" as const) : ("HIDDEN" as const),
    categoryId,
    summary: d.summary || null,
    facts: d.facts.filter(Boolean),
    description: d.description || null,
    extras: d.extras.map((x) => ({ name: x.name, price: toMinor(x.price, country) })),
    questions: d.questions.map((q) => ({ label: q.label, type: q.type, required: q.required, hint: q.hint })),
  };
  const images = d.images.map((im, i) => ({
    provider: "CLOUDINARY" as const,
    url: im.url,
    key: im.key,
    width: im.width,
    height: im.height,
    position: i,
  }));
  const optionGroups = d.options.map((g, i) => {
    const seen = new Set<string>();
    const values: { value: string; add: number }[] = [];
    for (const [j, value] of g.values.entries()) {
      if (seen.has(value)) continue;
      seen.add(value);
      values.push({ value, add: g.adds[j] ?? 0 });
    }
    return {
      name: g.name,
      position: i,
      values: {
        create: values.map((v, j) => ({ value: v.value, position: j, priceDelta: toMinor(v.add, country) })),
      },
    };
  });

  const id = await db.$transaction(async (tx) => {
    if (d.id) {
      await tx.productImage.deleteMany({ where: { productId: d.id } });
      await tx.optionGroup.deleteMany({ where: { productId: d.id } });
      await tx.product.update({
        where: { id: d.id },
        data: { ...data, images: { create: images }, optionGroups: { create: optionGroups } },
      });
      return d.id;
    }
    const p = await tx.product.create({
      data: {
        ...data,
        storeId: store.id,
        images: { create: images },
        optionGroups: { create: optionGroups },
      },
    });
    return p.id;
  });
  revalidatePath("/dashboard/products");
  return { ok: true, id };
}

export async function setVisible(id: string, visible: boolean): Promise<void> {
  const { store } = await myStore();
  await getDb().product.updateMany({
    where: { id, storeId: store.id },
    data: { status: visible ? "ACTIVE" : "HIDDEN" },
  });
  revalidatePath("/dashboard/products");
}

export async function deleteProduct(id: string): Promise<void> {
  const { store } = await myStore();
  // Archive instead of delete so past orders keep their product.
  await getDb().product.updateMany({ where: { id, storeId: store.id }, data: { status: "ARCHIVED" } });
  revalidatePath("/dashboard/products");
}
