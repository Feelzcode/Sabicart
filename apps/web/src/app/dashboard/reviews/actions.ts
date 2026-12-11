"use server";

import { revalidatePath } from "next/cache";
import { replyToReview, reportReview } from "@/server/reviews";
import { getPrimaryStore, requireUser } from "@/server/session";

type R = { ok: boolean; error?: string };

async function storeId() {
  const user = await requireUser("/dashboard/reviews");
  return (await getPrimaryStore(user.id))?.id ?? null;
}
const done = (e: string | null): R => {
  revalidatePath("/dashboard/reviews");
  return e ? { ok: false, error: e } : { ok: true };
};

export async function reply(id: string, text: string): Promise<R> {
  const s = await storeId();
  if (!s) return { ok: false, error: "Store not found." };
  return done(await replyToReview(id, s, text));
}

export async function report(id: string, reason: string): Promise<R> {
  const s = await storeId();
  if (!s) return { ok: false, error: "Store not found." };
  return done(await reportReview(id, s, reason));
}
