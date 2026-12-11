import "server-only";
import { randomInt } from "node:crypto";
import { hmac } from "@/server/crypto";
import { getDb } from "@/server/db";
import { layout, sendEmail } from "@/server/email";
import { quiet } from "@/server/orders/core";
import { audit, tellAdmins } from "@/server/trust";

/**
 * Data requests under the Nigeria Data Protection Act 2023: a copy of your data, a correction, or deletion.
 * The requester proves they own the email with a 6-digit code; then KobaCart handles it.
 * Order records needed for tax and accounting are kept but anonymised when a buyer asks for deletion.
 */
export const TYPES = {
  EXPORT: "Get a copy of my data",
  CORRECT: "Correct my data",
  DELETE: "Delete my data",
} as const;
const codeHash = (id: string, code: string) => hmac(`dsr:${id}:${code}`);
const norm = (e: string) => e.trim().toLowerCase();

export async function startRequest(v: {
  email: string;
  role: "BUYER" | "SELLER";
  type: keyof typeof TYPES;
  reason: string;
}) {
  const email = norm(v.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  const db = getDb();
  const recent = await db.dataRequest.count({
    where: { email, createdAt: { gte: new Date(Date.now() - 3_600_000) } },
  });
  if (recent >= 3) return { error: "Too many requests. Please try again in an hour." };
  const user =
    v.role === "SELLER" ? await db.user.findUnique({ where: { email }, select: { id: true } }) : null;
  const ref = `DR-${Date.now().toString(36).toUpperCase()}${randomInt(10, 99)}`;
  const code = String(randomInt(100000, 1000000));
  const r = await db.dataRequest.create({
    data: {
      reference: ref,
      email,
      role: v.role,
      userId: user?.id ?? null,
      type: v.type,
      reason: v.reason.trim().slice(0, 500) || null,
      codeExpires: new Date(Date.now() + 15 * 60_000),
    },
  });
  await db.dataRequest.update({ where: { id: r.id }, data: { codeHash: codeHash(r.id, code) } });
  await quiet(
    sendEmail({
      to: email,
      subject: `Your KobaCart code: ${code}`,
      text: `Your code to confirm your data request (${TYPES[v.type]}) is ${code}. It expires in 15 minutes. If you didn't ask for this, ignore this email.`,
      html: layout(
        "Confirm your data request",
        `<p>Your code to confirm your request (${TYPES[v.type]}) is</p><p style="font-size:28px;font-weight:800;letter-spacing:4px">${code}</p><p>It expires in 15 minutes. If you didn't ask for this, ignore this email.</p>`,
      ),
    }),
  );
  return { id: r.id };
}

export async function confirmRequest(id: string, code: string) {
  const db = getDb();
  const r = await db.dataRequest.findUnique({ where: { id } });
  if (!r) return { error: "This request has expired. Please start again." };
  if (r.status !== "PENDING_CODE") return { error: "This request has expired. Please start again." };
  if (!r.codeExpires || r.codeExpires < new Date())
    return { error: "The code has expired. Please start again." };
  if (!r.codeHash || r.codeHash !== codeHash(r.id, code.replace(/\D/g, "")))
    return { error: "That code isn't right." };
  await db.dataRequest.update({
    where: { id },
    data: { status: "CONFIRMED", confirmedAt: new Date(), codeHash: null },
  });
  await tellAdmins(
    `Data request ${r.reference}`,
    `${TYPES[r.type]} from a ${r.role.toLowerCase()} (${r.email}).\nHandle it in Admin → Trust & Safety → Data requests.`,
  );
  return { reference: r.reference };
}

/** Everything KobaCart holds about this email, for a copy request. */
export async function exportData(email: string) {
  const db = getDb();
  const e = norm(email);
  const [user, customers] = await Promise.all([
    db.user.findUnique({
      where: { email: e },
      select: {
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        createdAt: true,
        ownedStores: { select: { name: true, slug: true, country: true, createdAt: true } },
      },
    }),
    db.customer.findMany({
      where: { email: e },
      select: {
        name: true,
        phone: true,
        email: true,
        store: { select: { name: true } },
        orders: {
          select: {
            reference: true,
            status: true,
            total: true,
            currency: true,
            createdAt: true,
            address: true,
            review: { select: { rating: true, body: true, createdAt: true } },
          },
        },
      },
    }),
  ]);
  return { generatedAt: new Date().toISOString(), email: e, account: user, purchases: customers };
}

/** KobaCart completes a confirmed request. */
export async function completeRequest(id: string, adminId: string, note: string) {
  const db = getDb();
  const r = await db.dataRequest.findUnique({ where: { id } });
  if (!r) return "This request isn't waiting.";
  if (r.status !== "CONFIRMED") return "This request isn't waiting.";
  if (r.type === "DELETE") {
    if (r.role === "BUYER") {
      const cs = await db.customer.findMany({ where: { email: r.email }, select: { id: true } });
      const ids = cs.map((c) => c.id);
      await db.review.updateMany({
        where: { order: { customerId: { in: ids } } },
        data: { buyerName: "Buyer" },
      });
      await db.order.updateMany({ where: { customerId: { in: ids } }, data: { address: null } });
      for (const id of ids)
        await db.customer.update({
          where: { id },
          data: { name: "Deleted buyer", email: null, phone: `deleted-${id}` },
        });
    } else if (r.userId) {
      const when = new Date(Date.now() + 30 * 86_400_000);
      await db.user.update({
        where: { id: r.userId },
        data: { deactivatedAt: new Date(), deleteScheduledAt: when },
      });
      await db.store.updateMany({ where: { ownerId: r.userId }, data: { status: "DEACTIVATED" } });
    }
  }
  await db.dataRequest.update({
    where: { id },
    data: { status: "DONE", completedAt: new Date(), note: note.trim().slice(0, 500) || null },
  });
  await audit("data.completed", r.reference, {
    userId: adminId,
    reason: `${r.type}${note ? `: ${note}` : ""}`,
  });
  await quiet(
    sendEmail({
      to: r.email,
      subject: `Your data request ${r.reference} is done`,
      text: `We've completed your request (${TYPES[r.type]}).${note ? `\n\n${note}` : ""}`,
      html: layout(
        "Your data request is done",
        `<p>We've completed your request (${TYPES[r.type]}).</p>${note ? `<p>${note.replace(/</g, "&lt;")}</p>` : ""}`,
      ),
    }),
  );
  return null;
}
