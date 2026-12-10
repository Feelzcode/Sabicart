"use server";

import type { PlanId } from "@sabicart/core";
import { revalidatePath } from "next/cache";
import { type Item, quote, removeCard, scheduleChange, setAutoRenew, startCheckout } from "@/server/billing";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";

export type Quote = {
  lines: { label: string; amount: number; kind: string }[];
  credit: number;
  creditNote: string | null;
  total: number;
  card: { brand: string; last4: string; exp: string } | null;
};

const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");

/** Only the owner pays for and changes the plan. */
async function owner() {
  const user = await requireUser("/dashboard/billing");
  const store = await getPrimaryStore(user.id);
  if (store && store.ownerId !== user.id) throw new Error("Only the store owner can manage billing.");
  return { user, store };
}

export async function quoteAction(
  items: Item[],
): Promise<{ ok: true; q: Quote } | { ok: false; error: string }> {
  try {
    const { user, store } = await owner();
    const q = await quote(user.id, store?.id ?? null, items);
    const sub = await getDb().subscription.findUnique({ where: { userId: user.id } });
    const unused = Number(
      (q.lines.find((l) => l.kind === "PLAN")?.meta as { unused?: number } | undefined)?.unused ?? 0,
    );
    return {
      ok: true,
      q: {
        lines: q.lines.map((l) => ({ label: l.label, amount: l.amount, kind: l.kind })),
        credit: q.credit,
        creditNote: q.credit
          ? unused
            ? "Credit for unused days on your current plan"
            : "Plan credit"
          : null,
        total: q.total,
        card:
          sub?.cardAuthEnc && sub.cardLast4
            ? { brand: sub.cardBrand ?? "Card", last4: sub.cardLast4, exp: sub.cardExp ?? "" }
            : null,
      },
    };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

export async function payAction(
  items: Item[],
  o: { useCard: boolean; saveCard: boolean },
): Promise<
  | { ok: true; status: "paid" | "pending" | "failed"; url?: string; error?: string }
  | { ok: false; error: string }
> {
  try {
    const { user, store } = await owner();
    const r = await startCheckout(user.id, store?.id ?? null, items, { ...o, email: user.email });
    if (r.status === "paid") revalidatePath("/dashboard", "layout");
    return { ok: true, ...r };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

export async function changePlanAction(to: PlanId | null): Promise<{ ok: boolean; error?: string }> {
  try {
    const { user } = await owner();
    const sub = await getDb().subscription.findUnique({ where: { userId: user.id } });
    if (!sub || sub.plan === "STARTER") return { ok: false, error: "You're on Starter already." };
    await scheduleChange(user.id, to);
    await getDb().auditLog.create({
      data: { userId: user.id, action: to ? "billing.scheduled" : "billing.kept", meta: { to } },
    });
    revalidatePath("/dashboard/billing");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

export async function cardAction(
  a: "remove" | "auto-on" | "auto-off",
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { user } = await owner();
    if (a === "remove") await removeCard(user.id);
    else await setAutoRenew(user.id, a === "auto-on");
    revalidatePath("/dashboard/billing");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}
