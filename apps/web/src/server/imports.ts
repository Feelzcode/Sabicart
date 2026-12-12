import "server-only";
import { type CountryCode, IMPORT_LIMITS, type PlanId, slugify, toMinor } from "@sabicart/core";
import { z } from "zod";
import { getDb } from "@/server/db";
import { copyRemoteImage, storageReady } from "@/server/storage";

/**
 * Product imports. The browser reads the file and sends products in batches; nothing here keeps
 * the file. Framework-free apart from the database, so it moves to NestJS as a service as is.
 */

export type ImportSourceId = "SHEET" | "SHOPIFY" | "WOO";
export type Left = { n: string; why: string; f?: boolean };
type Snapshot = {
  id: string;
  name: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  description: string | null;
  categoryId: string | null;
  sku: string | null;
  images: {
    provider: "CLOUDINARY" | "R2";
    key: string;
    url: string;
    width: number | null;
    height: number | null;
    alt: string | null;
    position: number;
  }[];
  options: {
    name: string;
    position: number;
    values: { value: string; position: number; priceDelta?: number }[];
  }[];
};
type QueueItem = { p: string; u: string[]; r: boolean };

const LEFT_MAX = 1000;
const L = IMPORT_LIMITS;

export const productSchema = z.object({
  name: z.string().trim().min(2).max(L.name),
  price: z.number().positive().max(L.maxPrice),
  compareAt: z.number().positive().max(L.maxPrice).nullable(),
  stock: z.number().int().min(0).max(1_000_000),
  description: z.string().max(L.description),
  category: z.string().trim().max(L.category),
  sku: z.string().trim().max(64),
  images: z.array(z.string().url().max(2000)).max(L.photos),
  options: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(L.optionName),
        values: z.array(z.string().trim().min(1).max(L.value)).min(1).max(L.values),
      }),
    )
    .max(L.options),
});
export const batchSchema = z.object({
  items: z
    .array(
      z.object({
        action: z.enum(["new", "update"]),
        matchId: z.string().max(40).optional(),
        hidden: z.boolean(),
        product: productSchema,
      }),
    )
    .max(100),
  left: z
    .array(z.object({ n: z.string().max(200), why: z.string().max(200), f: z.boolean().optional() }))
    .max(5000),
});
export type Batch = z.infer<typeof batchSchema>;

/** Products already in the store, for matching duplicates in the browser. */
export async function productsForMatching(storeId: string) {
  return getDb().product.findMany({
    where: { storeId, status: { not: "ARCHIVED" } },
    select: { id: true, name: true, sku: true, price: true, stock: true },
    orderBy: { createdAt: "asc" },
  });
}

/** How many more products the store can add, with the numbers the limit screen shows. */
export async function importRoom(storeId: string, ownerId: string) {
  const { planFor } = await import("@/server/plan");
  const { productCap, storeExtras, getCatalog, getFeatures } = await import("@/server/billing");
  const db = getDb();
  const plan = await planFor(ownerId);
  const [count, cap, extras, catalog, features] = await Promise.all([
    db.product.count({ where: { storeId, status: { not: "ARCHIVED" } } }),
    productCap(storeId, ownerId, plan),
    storeExtras(storeId),
    getCatalog(),
    getFeatures(),
  ]);
  return {
    plan: plan as PlanId,
    count,
    cap,
    room: Math.max(0, cap - count),
    canBuySlots: !extras.slots && features.slots === "live",
    slotPrice: catalog.slots,
    growthMonthly: catalog.GROWTH.MONTHLY,
    proMonthly: catalog.PRO.MONTHLY,
  };
}

export async function startImport(o: {
  storeId: string;
  userId: string;
  source: ImportSourceId;
  fileName: string;
  rows: number;
  products: number;
}) {
  const job = await getDb().importJob.create({
    data: {
      storeId: o.storeId,
      userId: o.userId,
      source: o.source,
      fileName: o.fileName.slice(0, 160) || "products.csv",
      rows: Math.max(0, Math.min(o.rows, 100_000)),
      products: Math.max(0, Math.min(o.products, 100_000)),
    },
    select: { id: true },
  });
  return job.id;
}

async function ownJob(jobId: string, storeId: string) {
  const job = await getDb().importJob.findFirst({ where: { id: jobId, storeId } });
  if (!job) throw new Error("Import not found");
  return job;
}

/** Add or update one batch of products. Room on the plan is checked here, not trusted from the browser. */
export async function importBatch(
  jobId: string,
  store: { id: string; ownerId: string; country: string },
  batch: Batch,
  showOnStore: boolean,
) {
  const job = await ownJob(jobId, store.id);
  if (job.status !== "RUNNING") throw new Error("This import has already finished");
  const db = getDb();
  const country = store.country as CountryCode;
  const left: Left[] = [...batch.left];
  const queue: QueueItem[] = [];
  const before: Snapshot[] = [];
  const addedIds: string[] = [];
  let updated = 0;
  let hidden = 0;

  const { room } = await importRoom(store.id, store.ownerId);
  let free = room;
  const slugs = new Set(
    (await db.product.findMany({ where: { storeId: store.id }, select: { slug: true } })).map((p) => p.slug),
  );
  const cats = new Map<string, string>();
  const categoryId = async (name: string) => {
    if (!name) return null;
    const slug = slugify(name) || "other";
    const hit = cats.get(slug);
    if (hit) return hit;
    const c = await db.category.upsert({
      where: { storeId_slug: { storeId: store.id, slug } },
      update: {},
      create: {
        storeId: store.id,
        name,
        slug,
        position: await db.category.count({ where: { storeId: store.id } }),
      },
    });
    cats.set(slug, c.id);
    return c.id;
  };
  const uniqueSlug = (name: string) => {
    const base = slugify(name) || "product";
    let s = base;
    for (let n = 2; slugs.has(s); n++) s = `${base}-${n}`;
    slugs.add(s);
    return s;
  };
  // Keeps a choice's extra cost when an update brings the same group and value again.
  const optionCreate = (
    opts: Batch["items"][number]["product"]["options"],
    keep: { name: string; values: { value: string; priceDelta: number }[] }[] = [],
  ) =>
    opts.map((g, i) => {
      const old = keep.find((k) => k.name.toLowerCase() === g.name.toLowerCase());
      return {
        name: g.name,
        position: i,
        values: {
          create: [...new Set(g.values)].map((value, j) => ({
            value,
            position: j,
            priceDelta:
              old?.values.find((v) => v.value.toLowerCase() === value.toLowerCase())?.priceDelta ?? 0,
          })),
        },
      };
    });

  for (const it of batch.items) {
    const d = it.product;
    if (d.compareAt !== null && d.compareAt <= d.price) d.compareAt = null;
    const fields = {
      name: d.name,
      price: toMinor(d.price, country),
      compareAtPrice: d.compareAt === null ? null : toMinor(d.compareAt, country),
      stock: d.stock,
      description: d.description || null,
      sku: d.sku || null,
      categoryId: await categoryId(d.category),
    };
    if (it.action === "update" && it.matchId) {
      const cur = await db.product.findFirst({
        where: { id: it.matchId, storeId: store.id, status: { not: "ARCHIVED" } },
        include: {
          images: { orderBy: { position: "asc" } },
          optionGroups: {
            orderBy: { position: "asc" },
            include: { values: { orderBy: { position: "asc" } } },
          },
        },
      });
      if (!cur) {
        left.push({ n: d.name, why: "The product it matched is no longer in your store", f: true });
        continue;
      }
      before.push({
        id: cur.id,
        name: cur.name,
        price: cur.price,
        compareAtPrice: cur.compareAtPrice,
        stock: cur.stock,
        description: cur.description,
        categoryId: cur.categoryId,
        sku: cur.sku,
        images: cur.images.map((m) => ({
          provider: m.provider,
          key: m.key,
          url: m.url,
          width: m.width,
          height: m.height,
          alt: m.alt,
          position: m.position,
        })),
        options: cur.optionGroups.map((g) => ({
          name: g.name,
          position: g.position,
          values: g.values.map((v) => ({ value: v.value, position: v.position, priceDelta: v.priceDelta })),
        })),
      });
      await db.$transaction(async (tx) => {
        if (d.options.length) await tx.optionGroup.deleteMany({ where: { productId: cur.id } });
        await tx.product.update({
          where: { id: cur.id },
          data: {
            ...fields,
            description: fields.description ?? cur.description,
            categoryId: fields.categoryId ?? cur.categoryId,
            sku: fields.sku ?? cur.sku,
            ...(d.options.length
              ? { optionGroups: { create: optionCreate(d.options, cur.optionGroups) } }
              : {}),
          },
        });
      });
      if (d.images.length) queue.push({ p: cur.id, u: d.images, r: true });
      updated++;
      continue;
    }
    if (free <= 0) {
      left.push({ n: d.name, why: "No room on your plan" });
      continue;
    }
    const hide = !showOnStore || it.hidden;
    const p = await db.product.create({
      data: {
        ...fields,
        storeId: store.id,
        slug: uniqueSlug(d.name),
        status: hide ? "HIDDEN" : "ACTIVE",
        optionGroups: { create: optionCreate(d.options) },
      },
      select: { id: true },
    });
    free--;
    if (hide) hidden++;
    addedIds.push(p.id);
    if (d.images.length) queue.push({ p: p.id, u: d.images, r: false });
  }

  const skipped = left.filter((x) => !x.f).length;
  const failed = left.length - skipped;
  const photos = queue.reduce((a, q) => a + q.u.length, 0);
  const prevLeft = (job.notImported as Left[]) ?? [];
  await db.importJob.update({
    where: { id: job.id },
    data: {
      added: { increment: addedIds.length },
      updated: { increment: updated },
      skipped: { increment: skipped },
      failed: { increment: failed },
      hidden: { increment: hidden },
      photosTotal: { increment: storageReady() ? photos : 0 },
      photosFailed: { increment: storageReady() ? 0 : photos },
      addedIds: { push: addedIds },
      notImported: [...prevLeft, ...left].slice(0, LEFT_MAX),
      before: [...((job.before as Snapshot[]) ?? []), ...before],
      photoQueue: storageReady() ? [...((job.photoQueue as QueueItem[]) ?? []), ...queue] : [],
    },
  });
  return { added: addedIds.length, updated, left: left.length };
}

export async function finishImport(jobId: string, storeId: string) {
  const job = await ownJob(jobId, storeId);
  if (job.status !== "RUNNING") return job;
  const status = job.added + job.updated === 0 ? "FAILED" : job.skipped + job.failed > 0 ? "PARTIAL" : "DONE";
  return getDb().importJob.update({ where: { id: job.id }, data: { status, finishedAt: new Date() } });
}

/** Copy queued photos into our storage for a while, then stop; call again until nothing is left. */
export async function copyImportPhotos(jobId: string, storeId: string | null, budgetMs = 20_000) {
  const db = getDb();
  const job = storeId
    ? await ownJob(jobId, storeId)
    : await db.importJob.findUnique({ where: { id: jobId } });
  if (!job) throw new Error("Import not found");
  let queue = (job.photoQueue as QueueItem[]) ?? [];
  if (job.status === "UNDONE") queue = [];
  const start = Date.now();
  let done = 0;
  let failed = 0;
  while (queue.length && Date.now() - start < budgetMs) {
    const q = queue[0] as QueueItem;
    const exists = await db.product.findUnique({ where: { id: q.p }, select: { id: true, status: true } });
    if (!exists || exists.status === "ARCHIVED") {
      queue = queue.slice(1);
      continue;
    }
    const copies: Awaited<ReturnType<typeof copyRemoteImage>>[] = [];
    for (let i = 0; i < q.u.length; i += 4)
      copies.push(
        ...(await Promise.all(
          q.u.slice(i, i + 4).map((u) => copyRemoteImage(u, `sabicart/${job.storeId}/products`)),
        )),
      );
    const ok = copies.filter((c): c is NonNullable<typeof c> => Boolean(c));
    done += ok.length;
    failed += copies.length - ok.length;
    if (ok.length)
      await db.$transaction(async (tx) => {
        if (q.r) await tx.productImage.deleteMany({ where: { productId: q.p } });
        const base = q.r ? 0 : await tx.productImage.count({ where: { productId: q.p } });
        await tx.productImage.createMany({
          data: ok.map((c, i) => ({
            productId: q.p,
            provider: "CLOUDINARY" as const,
            url: c.url,
            key: c.key,
            width: c.width,
            height: c.height,
            position: base + i,
          })),
        });
      });
    queue = queue.slice(1);
  }
  const after = await db.importJob.update({
    where: { id: job.id },
    data: { photoQueue: queue, photosDone: { increment: done }, photosFailed: { increment: failed } },
    select: { photosTotal: true, photosDone: true, photosFailed: true, photoQueue: true },
  });
  return {
    total: after.photosTotal,
    done: after.photosDone,
    failed: after.photosFailed,
    left: (after.photoQueue as QueueItem[]).length,
  };
}

/** Undo: remove what the import added (archive any that already have orders) and restore what it changed. */
export async function undoImport(jobId: string, storeId: string) {
  const db = getDb();
  const job = await ownJob(jobId, storeId);
  if (job.status === "UNDONE") return { removed: 0, restored: 0 };
  let removed = 0;
  for (const id of job.addedIds) {
    const p = await db.product.findFirst({
      where: { id, storeId },
      select: { id: true, _count: { select: { orderItems: true } } },
    });
    if (!p) continue;
    if (p._count.orderItems) await db.product.update({ where: { id }, data: { status: "ARCHIVED" } });
    else await db.product.delete({ where: { id } });
    removed++;
  }
  let restored = 0;
  for (const s of (job.before as Snapshot[]) ?? []) {
    const p = await db.product.findFirst({ where: { id: s.id, storeId }, select: { id: true } });
    if (!p) continue;
    await db.$transaction(async (tx) => {
      await tx.productImage.deleteMany({ where: { productId: s.id } });
      await tx.optionGroup.deleteMany({ where: { productId: s.id } });
      await tx.product.update({
        where: { id: s.id },
        data: {
          name: s.name,
          price: s.price,
          compareAtPrice: s.compareAtPrice,
          stock: s.stock,
          description: s.description,
          categoryId: s.categoryId,
          sku: s.sku,
          images: { create: s.images },
          optionGroups: {
            create: s.options.map((g) => ({
              name: g.name,
              position: g.position,
              values: { create: g.values },
            })),
          },
        },
      });
    });
    restored++;
  }
  await db.importJob.update({
    where: { id: job.id },
    data: { status: "UNDONE", undoneAt: new Date(), photoQueue: [] },
  });
  return { removed, restored };
}

export async function storeImports(storeId: string, take = 20) {
  return getDb().importJob.findMany({
    where: { storeId },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      source: true,
      fileName: true,
      status: true,
      added: true,
      updated: true,
      skipped: true,
      failed: true,
      hidden: true,
      photosTotal: true,
      photosDone: true,
      photosFailed: true,
      notImported: true,
      createdAt: true,
      undoneAt: true,
    },
  });
}

export async function adminImports(take = 100) {
  return getDb().importJob.findMany({
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      source: true,
      status: true,
      rows: true,
      products: true,
      added: true,
      updated: true,
      skipped: true,
      failed: true,
      hidden: true,
      photosTotal: true,
      photosDone: true,
      photosFailed: true,
      notImported: true,
      createdAt: true,
      store: { select: { id: true, name: true, slug: true } },
    },
  });
}

/** Daily fallback: finish copying photos the seller left before they were done. */
export async function copyLeftoverPhotos(budgetMs = 60_000) {
  const start = Date.now();
  const jobs = await getDb().importJob.findMany({
    where: {
      createdAt: { lt: new Date(Date.now() - 10 * 60_000) },
      status: { not: "UNDONE" },
      NOT: { photoQueue: { equals: [] } },
    },
    select: { id: true },
    take: 20,
  });
  let n = 0;
  for (const j of jobs) {
    if (Date.now() - start > budgetMs) break;
    await copyImportPhotos(j.id, null, Math.min(20_000, budgetMs - (Date.now() - start)));
    n++;
  }
  return n;
}
