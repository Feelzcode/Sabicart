"use server";

import { revalidatePath } from "next/cache";
import { addMessage, buyerAnswer, escalate } from "@/server/cases";
import { getDb } from "@/server/db";
import { checkOrderToken } from "@/server/orders/core";
import { isOurImage } from "@/server/storage";

type R = { ok: boolean; error?: string };

async function load(orderId: string, k: string) {
  if (!checkOrderToken(orderId, k)) return null;
  return getDb().case.findUnique({ where: { orderId } });
}

const done = (orderId: string, e: string | null): R => {
  revalidatePath(`/report/${orderId}`);
  return e ? { ok: false, error: e } : { ok: true };
};

export async function buyerMessage(orderId: string, k: string, body: string): Promise<R> {
  const c = await load(orderId, k);
  if (!c) return { ok: false, error: "Report not found." };
  return done(orderId, await addMessage(c.id, "BUYER", body));
}

export async function buyerDecides(orderId: string, k: string, accept: boolean): Promise<R> {
  const c = await load(orderId, k);
  if (!c) return { ok: false, error: "Report not found." };
  return done(orderId, await buyerAnswer(c.id, orderId, accept));
}

export async function buyerStepIn(orderId: string, k: string, note: string, files: string[]): Promise<R> {
  const c = await load(orderId, k);
  if (!c) return { ok: false, error: "Report not found." };
  if (files.some((u) => !isOurImage(u)))
    return { ok: false, error: "A photo didn't upload. Please try again." };
  return done(orderId, await escalate(c.id, { note, files, from: "BUYER" }));
}
