"use server";

import { type CountryCode, toMinor } from "@sabicart/core";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { addMessage, escalate, type Offer, sellerOffer } from "@/server/cases";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";
import { isOurImage, storageReady, uploadTicket } from "@/server/storage";

type R = { ok: boolean; error?: string };

async function load(orderId: string) {
  const user = await requireUser("/dashboard/problems");
  const store = await getPrimaryStore(user.id);
  if (!store) return null;
  const c = await getDb().case.findFirst({ where: { orderId, storeId: store.id } });
  return c ? { c, store } : null;
}

const done = (orderId: string, e: string | null): R => {
  revalidatePath(`/dashboard/problems/${orderId}`);
  revalidatePath("/dashboard/problems");
  return e ? { ok: false, error: e } : { ok: true };
};

export async function sellerMessage(orderId: string, body: string): Promise<R> {
  const x = await load(orderId);
  if (!x) return { ok: false, error: "Case not found." };
  return done(orderId, await addMessage(x.c.id, "SELLER", body));
}

const OfferIn = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("FULL") }),
  z.object({ kind: z.literal("PARTIAL"), amount: z.number().positive().max(100_000_000) }),
  z.object({
    kind: z.literal("REPLACEMENT"),
    address: z.string().trim().min(5, "Add the delivery address").max(200),
    courier: z.string().trim().min(2, "Add the courier or rider").max(60),
    eta: z.string().trim().min(2, "Add the expected delivery date").max(40),
  }),
]);

export async function makeOffer(orderId: string, input: unknown): Promise<R> {
  const x = await load(orderId);
  if (!x) return { ok: false, error: "Case not found." };
  const p = OfferIn.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Check the offer" };
  const v = p.data;
  const offer: Offer =
    v.kind === "PARTIAL" ? { kind: "PARTIAL", amount: toMinor(v.amount, x.store.country as CountryCode) } : v;
  return done(orderId, await sellerOffer(x.c.id, x.store.id, offer));
}

export async function sellerStepIn(
  orderId: string,
  input: { note: string; files: string[]; rider?: string; phone?: string },
): Promise<R> {
  const x = await load(orderId);
  if (!x) return { ok: false, error: "Case not found." };
  if (input.files.some((u) => !isOurImage(u)))
    return { ok: false, error: "A file didn't upload. Please try again." };
  return done(
    orderId,
    await escalate(x.c.id, {
      note: String(input.note ?? ""),
      files: input.files,
      rider: input.rider?.trim().slice(0, 60) || undefined,
      phone: input.phone?.trim().slice(0, 20) || undefined,
      from: "SELLER",
    }),
  );
}

export async function sellerPhotoUpload(orderId: string) {
  const x = await load(orderId);
  if (!x || !storageReady()) return { ticket: null };
  return { ticket: uploadTicket(`sabicart/cases/${x.store.id}`) };
}
