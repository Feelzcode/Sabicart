"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  type Batch,
  batchSchema,
  copyImportPhotos,
  finishImport,
  importBatch,
  startImport,
  undoImport,
} from "@/server/imports";
import { getPrimaryStore, requireUser } from "@/server/session";

type R<T> = ({ ok: true } & T) | { ok: false; error: string };

async function myStore() {
  const user = await requireUser("/dashboard/products/import");
  const store = await getPrimaryStore(user.id);
  if (!store) throw new Error("Set up your store first");
  return { user, store };
}
const fail = (e: unknown) => ({
  ok: false as const,
  error: e instanceof Error ? e.message : "Something went wrong. Try again.",
});

export async function beginImport(input: {
  source: "SHEET" | "SHOPIFY" | "WOO";
  fileName: string;
  rows: number;
  products: number;
}): Promise<R<{ jobId: string }>> {
  try {
    const { user, store } = await myStore();
    const d = z
      .object({
        source: z.enum(["SHEET", "SHOPIFY", "WOO"]),
        fileName: z.string().max(300),
        rows: z.number().int().min(0),
        products: z.number().int().min(0),
      })
      .parse(input);
    return { ok: true, jobId: await startImport({ storeId: store.id, userId: user.id, ...d }) };
  } catch (e) {
    return fail(e);
  }
}

export async function sendBatch(
  jobId: string,
  batch: Batch,
  showOnStore: boolean,
): Promise<R<{ added: number; updated: number }>> {
  try {
    const { store } = await myStore();
    const parsed = batchSchema.safeParse(batch);
    if (!parsed.success)
      return { ok: false, error: "Some product details couldn't be read. Check the file and try again." };
    const r = await importBatch(jobId, store, parsed.data, showOnStore);
    return { ok: true, added: r.added, updated: r.updated };
  } catch (e) {
    return fail(e);
  }
}

export async function endImport(jobId: string): Promise<R<{ status: string }>> {
  try {
    const { store } = await myStore();
    const j = await finishImport(jobId, store.id);
    revalidatePath("/dashboard/products");
    return { ok: true, status: j.status };
  } catch (e) {
    return fail(e);
  }
}

export async function copyPhotos(
  jobId: string,
): Promise<R<{ total: number; done: number; failed: number; left: number }>> {
  try {
    const { store } = await myStore();
    const r = await copyImportPhotos(jobId, store.id, 20_000);
    if (!r.left) revalidatePath("/dashboard/products");
    return { ok: true, ...r };
  } catch (e) {
    return fail(e);
  }
}

export async function undo(jobId: string): Promise<R<{ removed: number; restored: number }>> {
  try {
    const { store } = await myStore();
    const r = await undoImport(jobId, store.id);
    revalidatePath("/dashboard/products");
    revalidatePath("/dashboard/products/import");
    return { ok: true, ...r };
  } catch (e) {
    return fail(e);
  }
}
